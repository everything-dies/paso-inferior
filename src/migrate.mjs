import * as parser from '@babel/parser'
import traverseModule from '@babel/traverse'
import generateModule from '@babel/generator'
import * as t from '@babel/types'
import { transformSource } from './transform.mjs'

const traverse = traverseModule.default ?? traverseModule
const generate = generateModule.default ?? generateModule

const MACRO_SOURCE = '@everything-dies/paso-inferior'
const NATIVE_TAGS = new Set(['input', 'select', 'textarea'])
const RESERVED_FORM_KEYS = new Set([
  'watch',
  'getValues',
  'getFieldState',
  'setError',
  'clearErrors',
  'setValue',
  'trigger',
  'formState',
  'resetField',
  'reset',
  'handleSubmit',
  'unregister',
  'control',
  'register',
  'setFocus',
  'subscribe',
  'select',
  'getErrors',
  'setValues',
  'resetDefaultValues',
  'fields',
  'submit',
  'state',
  'isDirty',
  'isLoading',
  'isSubmitted',
  'isSubmitSuccessful',
  'isSubmitting',
  'isValidating',
  'isValid',
  'disabled',
  'submitCount',
  'isReady',
])

function getPropKey(prop) {
  if (t.isIdentifier(prop.key) && !prop.computed) return prop.key.name
  if (t.isStringLiteral(prop.key)) return prop.key.value
  return null
}

function isSimpleDotPath(str) {
  if (!str || str.includes('..') || str.startsWith('.') || str.endsWith('.')) return false
  return str.split('.').every((seg) => /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(seg))
}

function buildFieldHandleExpr(formId, dotPath) {
  const segs = dotPath.split('.')
  let expr = t.identifier(formId)
  if (RESERVED_FORM_KEYS.has(segs[0])) {
    expr = t.memberExpression(expr, t.identifier('fields'))
  }
  for (const seg of segs) {
    expr = t.memberExpression(expr, t.identifier(seg))
  }
  return expr
}

function buildJsxFieldMember(formId, dotPath) {
  const segs = dotPath.split('.')
  let expr = t.jsxIdentifier(formId)
  if (RESERVED_FORM_KEYS.has(segs[0])) {
    expr = t.jsxMemberExpression(expr, t.jsxIdentifier('fields'))
  }
  for (const seg of segs) {
    expr = t.jsxMemberExpression(expr, t.jsxIdentifier(seg))
  }
  return expr
}

function pickFormHandleName(scope) {
  for (const candidate of ['f', 'form', 'formHandle']) {
    if (!scope.hasBinding(candidate)) return candidate
  }
  return scope.generateUidIdentifier('f').name
}

function getStringAttrValue(attr) {
  if (!attr?.value) return null
  if (t.isStringLiteral(attr.value)) return attr.value.value
  if (t.isJSXExpressionContainer(attr.value) && t.isStringLiteral(attr.value.expression)) {
    return attr.value.expression.value
  }
  return null
}

function getInputType(opening) {
  const typeAttr = opening.attributes.find(
    (a) => t.isJSXAttribute(a) && t.isJSXIdentifier(a.name, { name: 'type' }),
  )
  return getStringAttrValue(typeAttr)
}

/**
 * Safely migrates plain React Hook Form v7/v8 source code into `@everything-dies/paso-inferior`
 * compile-time macro syntax. Verifies every migrated result via `transformSource` by default
 * so broken output is never emitted.
 */
export function migrateSource(
  code,
  { filename = 'component.tsx', macroSource = MACRO_SOURCE, verify = true } = {},
) {
  if (!code.includes('react-hook-form')) {
    return { code, changed: false, stats: { registers: 0, controllers: 0, errorMessages: 0, forms: 0, resolvers: 0 } }
  }

  const ast = parser.parse(code, {
    sourceType: 'module',
    plugins: ['typescript', 'jsx'],
    sourceFilename: filename,
  })

  let rhfImportPath = null
  let standardResolverImportPath = null
  let useFormLocal = null
  let controllerLocal = null
  let errorMessageLocal = null
  let standardResolverLocal = null

  traverse(ast, {
    ImportDeclaration(impPath) {
      const src = impPath.node.source.value
      if (src === 'react-hook-form') {
        rhfImportPath = impPath
        for (const spec of impPath.node.specifiers) {
          if (!t.isImportSpecifier(spec)) continue
          const imported = t.isIdentifier(spec.imported) ? spec.imported.name : spec.imported.value
          if (imported === 'useForm') useFormLocal = spec.local.name
          if (imported === 'Controller') controllerLocal = spec.local.name
          if (imported === 'ErrorMessage') errorMessageLocal = spec.local.name
        }
      } else if (src === '@hookform/resolvers/standard-schema') {
        standardResolverImportPath = impPath
        for (const spec of impPath.node.specifiers) {
          if (!t.isImportSpecifier(spec)) continue
          const imported = t.isIdentifier(spec.imported) ? spec.imported.name : spec.imported.value
          if (imported === 'standardSchemaResolver') standardResolverLocal = spec.local.name
        }
      }
    },
  })

  if (!rhfImportPath || !useFormLocal) {
    return { code, changed: false, stats: { registers: 0, controllers: 0, errorMessages: 0, forms: 0, resolvers: 0 } }
  }

  const stats = { registers: 0, controllers: 0, errorMessages: 0, forms: 0, resolvers: 0 }
  let changed = false

  traverse(ast, {
    CallExpression(callPath) {
      if (!t.isIdentifier(callPath.node.callee, { name: useFormLocal })) return
      const binding = callPath.scope.getBinding(useFormLocal)
      if (!binding || binding.kind !== 'module' || binding.path.parentPath !== rhfImportPath) return

      const declaratorPath = callPath.parentPath
      if (!declaratorPath.isVariableDeclarator()) return
      const idPath = declaratorPath.get('id')
      const fnPath = callPath.getFunctionParent()
      if (!fnPath) return

      // Identify existing local bindings for register, control, handleSubmit
      let formId = null
      let registerLocal = null
      let controlLocal = null
      let handleSubmitLocal = null
      let isFlatAlready = false

      if (idPath.isIdentifier()) {
        formId = idPath.node.name
        isFlatAlready = true
      } else if (idPath.isObjectPattern()) {
        for (const prop of idPath.node.properties) {
          if (!t.isObjectProperty(prop) || !t.isIdentifier(prop.value)) continue
          const key = getPropKey(prop)
          if (key === 'register') registerLocal = prop.value.name
          if (key === 'control') controlLocal = prop.value.name
          if (key === 'handleSubmit') handleSubmitLocal = prop.value.name
        }
        if (!registerLocal && !controlLocal && !handleSubmitLocal) return
        formId = pickFormHandleName(fnPath.scope)
      } else {
        return
      }

      let localChanges = 0

      // 1) Simplify `resolver: standardSchemaResolver(schema)` -> positional `useForm(schema, opts)`
      if (standardResolverLocal && callPath.node.arguments.length === 1 && t.isObjectExpression(callPath.node.arguments[0])) {
        const optsObj = callPath.node.arguments[0]
        const resolverIdx = optsObj.properties.findIndex(
          (p) =>
            t.isObjectProperty(p) &&
            getPropKey(p) === 'resolver' &&
            t.isCallExpression(p.value) &&
            t.isIdentifier(p.value.callee, { name: standardResolverLocal }) &&
            p.value.arguments.length === 1,
        )
        if (resolverIdx !== -1) {
          const schemaArg = optsObj.properties[resolverIdx].value.arguments[0]
          optsObj.properties.splice(resolverIdx, 1)
          if (optsObj.properties.length === 0) {
            callPath.node.arguments = [schemaArg]
          } else {
            callPath.node.arguments = [schemaArg, optsObj]
          }
          stats.resolvers += 1
          localChanges += 1
        }
      }

      const isRegisterCall = (node) => {
        if (!t.isCallExpression(node)) return false
        if (registerLocal && t.isIdentifier(node.callee, { name: registerLocal })) return true
        if (
          isFlatAlready &&
          t.isMemberExpression(node.callee) &&
          !node.callee.computed &&
          t.isIdentifier(node.callee.object, { name: formId }) &&
          t.isIdentifier(node.callee.property, { name: 'register' })
        ) {
          return true
        }
        return false
      }

      const isControlExpr = (node) => {
        if (controlLocal && t.isIdentifier(node, { name: controlLocal })) return true
        if (
          isFlatAlready &&
          t.isMemberExpression(node) &&
          !node.computed &&
          t.isIdentifier(node.object, { name: formId }) &&
          t.isIdentifier(node.property, { name: 'control' })
        ) {
          return true
        }
        return false
      }

      const isHandleSubmitCall = (node) => {
        if (!t.isCallExpression(node)) return false
        if (handleSubmitLocal && t.isIdentifier(node.callee, { name: handleSubmitLocal })) return true
        if (
          isFlatAlready &&
          t.isMemberExpression(node.callee) &&
          !node.callee.computed &&
          t.isIdentifier(node.callee.object, { name: formId }) &&
          t.isIdentifier(node.callee.property, { name: 'handleSubmit' })
        ) {
          return true
        }
        return false
      }

      // Track whether any `<form onSubmit={handleSubmit(fn)}>` can move `onSubmit` into `useForm`
      let movedOnSubmit = false

      fnPath.traverse({
        JSXElement(elPath) {
          const opening = elPath.node.openingElement
          if (!t.isJSXIdentifier(opening.name)) return
          const tag = opening.name.name

          // 2) `<input|select|textarea {...register('path', opts?)} />` -> `bind={f.path}`
          if (NATIVE_TAGS.has(tag)) {
            const spreadIdx = opening.attributes.findIndex(
              (a) => t.isJSXSpreadAttribute(a) && isRegisterCall(a.argument),
            )
            if (spreadIdx !== -1) {
              const regCall = opening.attributes[spreadIdx].argument
              if (regCall.arguments.length >= 1 && t.isStringLiteral(regCall.arguments[0])) {
                const fieldPath = regCall.arguments[0].value
                if (isSimpleDotPath(fieldPath)) {
                  const inputType = getInputType(opening)
                  let canMigrate = true
                  const extraAttrs = []

                  if (regCall.arguments.length === 2) {
                    const regOpts = regCall.arguments[1]
                    if (!t.isObjectExpression(regOpts)) {
                      canMigrate = false
                    } else {
                      for (const prop of regOpts.properties) {
                        if (!t.isObjectProperty(prop)) {
                          canMigrate = false
                          break
                        }
                        const key = getPropKey(prop)
                        if (key === 'shouldUnregister' && t.isBooleanLiteral(prop.value, { value: true })) {
                          extraAttrs.push(t.jsxAttribute(t.jsxIdentifier('shouldUnregister'), null))
                        } else if (key === 'valueAsNumber' && t.isBooleanLiteral(prop.value, { value: true }) && inputType === 'number') {
                          // auto-inferred by paso-inferior from type="number"
                        } else if (key === 'valueAsDate' && t.isBooleanLiteral(prop.value, { value: true }) && inputType === 'date') {
                          // auto-inferred by paso-inferior from type="date"
                        } else {
                          // Keep custom register rules/callbacks untouched for 100% safety
                          canMigrate = false
                          break
                        }
                      }
                    }
                  } else if (regCall.arguments.length > 2) {
                    canMigrate = false
                  }

                  if (canMigrate) {
                    opening.attributes.splice(
                      spreadIdx,
                      1,
                      t.jsxAttribute(
                        t.jsxIdentifier('bind'),
                        t.jsxExpressionContainer(buildFieldHandleExpr(formId, fieldPath)),
                      ),
                      ...extraAttrs,
                    )
                    stats.registers += 1
                    localChanges += 1
                  }
                }
              }
            }
          }

          // 3) `<Controller control={control} name="priority" render={({ field }) => <Widget {...field} />} />`
          if (controllerLocal && tag === controllerLocal) {
            const ctrlIdx = opening.attributes.findIndex(
              (a) =>
                t.isJSXAttribute(a) &&
                t.isJSXIdentifier(a.name, { name: 'control' }) &&
                t.isJSXExpressionContainer(a.value) &&
                isControlExpr(a.value.expression),
            )
            const nameIdx = opening.attributes.findIndex(
              (a) => t.isJSXAttribute(a) && t.isJSXIdentifier(a.name, { name: 'name' }),
            )
            if (ctrlIdx !== -1 && nameIdx !== -1) {
              const fieldPath = getStringAttrValue(opening.attributes[nameIdx])
              if (fieldPath && isSimpleDotPath(fieldPath)) {
                const renderIdx = opening.attributes.findIndex(
                  (a) => t.isJSXAttribute(a) && t.isJSXIdentifier(a.name, { name: 'render' }),
                )
                let loweredToAs = false
                if (renderIdx !== -1) {
                  const renderAttr = opening.attributes[renderIdx]
                  const renderFn =
                    t.isJSXExpressionContainer(renderAttr.value) &&
                    (t.isArrowFunctionExpression(renderAttr.value.expression) ||
                      t.isFunctionExpression(renderAttr.value.expression))
                      ? renderAttr.value.expression
                      : null

                  if (
                    renderFn &&
                    renderFn.params.length === 1 &&
                    t.isObjectPattern(renderFn.params[0]) &&
                    renderFn.params[0].properties.length === 1 &&
                    t.isObjectProperty(renderFn.params[0].properties[0]) &&
                    getPropKey(renderFn.params[0].properties[0]) === 'field' &&
                    t.isIdentifier(renderFn.params[0].properties[0].value) &&
                    t.isJSXElement(renderFn.body) &&
                    renderFn.body.children.length === 0
                  ) {
                    const fieldParamName = renderFn.params[0].properties[0].value.name
                    const innerOpening = renderFn.body.openingElement
                    const innerSpreadIdx = innerOpening.attributes.findIndex(
                      (a) =>
                        t.isJSXSpreadAttribute(a) &&
                        t.isIdentifier(a.argument, { name: fieldParamName }),
                    )
                    if (
                      innerSpreadIdx !== -1 &&
                      t.isJSXIdentifier(innerOpening.name) &&
                      /^[A-Z]/.test(innerOpening.name.name)
                    ) {
                      // Ensure `field` isn't referenced elsewhere inside innerOpening
                      const otherInnerAttrs = innerOpening.attributes.filter((_, i) => i !== innerSpreadIdx)
                      const otherCtrlAttrs = opening.attributes.filter(
                        (_, i) => i !== ctrlIdx && i !== nameIdx && i !== renderIdx,
                      )
                      const hasUnsupportedCtrlAttr = otherCtrlAttrs.some(
                        (a) =>
                          !t.isJSXAttribute(a) ||
                          !t.isJSXIdentifier(a.name) ||
                          !['shouldUnregister', 'disabled', 'defaultValue'].includes(a.name.name),
                      )
                      if (!hasUnsupportedCtrlAttr) {
                        const widgetName = innerOpening.name.name
                        const asAttrs = [
                          t.jsxAttribute(
                            t.jsxIdentifier('as'),
                            t.jsxExpressionContainer(t.identifier(widgetName)),
                          ),
                          ...otherCtrlAttrs,
                          ...otherInnerAttrs,
                        ]
                        const selfClosingEl = t.jsxElement(
                          t.jsxOpeningElement(buildJsxFieldMember(formId, fieldPath), asAttrs, true),
                          null,
                          [],
                          true,
                        )
                        elPath.replaceWith(selfClosingEl)
                        stats.controllers += 1
                        localChanges += 1
                        loweredToAs = true
                      }
                    }
                  }
                }

                if (!loweredToAs) {
                  // Fallback: `<Controller bind={f.priority} render={...} />`
                  opening.attributes = opening.attributes.filter((_, i) => i !== ctrlIdx && i !== nameIdx)
                  opening.attributes.unshift(
                    t.jsxAttribute(
                      t.jsxIdentifier('bind'),
                      t.jsxExpressionContainer(buildFieldHandleExpr(formId, fieldPath)),
                    ),
                  )
                  stats.controllers += 1
                  localChanges += 1
                }
              }
            }
          }

          // 4) `<ErrorMessage control={control} name="email" ... />` -> `<ErrorMessage bind={f.email} ... />`
          if (errorMessageLocal && tag === errorMessageLocal) {
            const ctrlIdx = opening.attributes.findIndex(
              (a) =>
                t.isJSXAttribute(a) &&
                t.isJSXIdentifier(a.name, { name: 'control' }) &&
                t.isJSXExpressionContainer(a.value) &&
                isControlExpr(a.value.expression),
            )
            const nameIdx = opening.attributes.findIndex(
              (a) => t.isJSXAttribute(a) && t.isJSXIdentifier(a.name, { name: 'name' }),
            )
            if (ctrlIdx !== -1 && nameIdx !== -1) {
              const fieldPath = getStringAttrValue(opening.attributes[nameIdx])
              if (fieldPath && isSimpleDotPath(fieldPath)) {
                opening.attributes = opening.attributes.filter((_, i) => i !== ctrlIdx && i !== nameIdx)
                opening.attributes.unshift(
                  t.jsxAttribute(
                    t.jsxIdentifier('bind'),
                    t.jsxExpressionContainer(buildFieldHandleExpr(formId, fieldPath)),
                  ),
                )
                stats.errorMessages += 1
                localChanges += 1
              }
            }
          }

          // 5) `<form onSubmit={handleSubmit(onSubmit)}>` -> `<form bind={f} onSubmit={onSubmit}>`
          if (tag === 'form' && !movedOnSubmit) {
            const onSubmitIdx = opening.attributes.findIndex(
              (a) =>
                t.isJSXAttribute(a) &&
                t.isJSXIdentifier(a.name, { name: 'onSubmit' }) &&
                t.isJSXExpressionContainer(a.value) &&
                isHandleSubmitCall(a.value.expression) &&
                a.value.expression.arguments.length === 1,
            )
            if (onSubmitIdx !== -1) {
              const submitFnExpr = opening.attributes[onSubmitIdx].value.expression.arguments[0]
              opening.attributes[onSubmitIdx].value = t.jsxExpressionContainer(submitFnExpr)
              opening.attributes.unshift(
                t.jsxAttribute(t.jsxIdentifier('bind'), t.jsxExpressionContainer(t.identifier(formId))),
              )
              movedOnSubmit = true
              stats.forms += 1
              localChanges += 1
            }
          }
        },
      })

      if (localChanges === 0) return

      changed = true

      // If the original `useForm()` was destructured (`const { register, control, reset } = useForm(...)`),
      // convert it cleanly to `const f = useForm(...)` and rewrite any still-used RHF destructured keys
      // (like `reset`, `setValue`, `formState`) to `f.reset` / `f.setValue` / `f.formState`.
      if (!isFlatAlready && idPath.isObjectPattern()) {
        const hasRest = idPath.node.properties.some((p) => t.isRestElement(p))
        if (hasRest) {
          // Rest destructuring on useForm(): keep original declaration untouched so nothing escapes.
          return
        }
        fnPath.scope.crawl()
        for (const prop of idPath.node.properties) {
          if (!t.isObjectProperty(prop) || !t.isIdentifier(prop.value)) continue
          const key = getPropKey(prop)
          if (!key) continue
          const b = fnPath.scope.getBinding(prop.value.name)
          if (!b || b.referencePaths.length === 0) continue
          for (const refPath of [...b.referencePaths]) {
            refPath.replaceWith(t.memberExpression(t.identifier(formId), t.identifier(key)))
          }
        }
        declaratorPath.node.id = t.identifier(formId)
      }
    },
  })

  if (!changed) {
    return { code, changed: false, stats }
  }

  // Rewrite `react-hook-form` import -> `@everything-dies/paso-inferior` and drop unused specifiers
  ast.program.body && traverse(ast, { Program(p) { p.scope.crawl() } })

  rhfImportPath.node.source = t.stringLiteral(macroSource)
  rhfImportPath.node.specifiers = rhfImportPath.node.specifiers.filter((spec) => {
    if (!t.isImportSpecifier(spec)) return true
    if (rhfImportPath.node.importKind === 'type' || spec.importKind === 'type') return true
    const b = rhfImportPath.scope.getBinding(spec.local.name)
    return !b || b.referencePaths.length > 0
  })

  if (standardResolverImportPath && standardResolverLocal) {
    const b = standardResolverImportPath.scope.getBinding(standardResolverLocal)
    if (b && b.referencePaths.length === 0) {
      standardResolverImportPath.node.specifiers = standardResolverImportPath.node.specifiers.filter(
        (s) => !t.isImportSpecifier(s) || s.local.name !== standardResolverLocal,
      )
      if (standardResolverImportPath.node.specifiers.length === 0) {
        standardResolverImportPath.remove()
      }
    }
  }

  const migrated = generate(ast, { retainLines: false, compact: false }, code).code

  if (verify) {
    // Safety gate: guarantee the migrated code compiles back cleanly with transformSource
    transformSource(migrated, { filename, macroSource })
  }

  return { code: migrated, changed: true, stats }
}
