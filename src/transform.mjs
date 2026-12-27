import crypto from 'node:crypto'
import * as parser from '@babel/parser'
import traverseModule from '@babel/traverse'
import generateModule from '@babel/generator'
import * as t from '@babel/types'

const traverse = traverseModule.default ?? traverseModule
const generate = generateModule.default ?? generateModule

const MACRO_SOURCE = '@everything-dies/paso-inferior'
const NATIVE_FIELD_TAGS = new Set(['input', 'select', 'textarea'])
const FIELD_FOR_NAME_METHODS = new Set([
  'setError',
  'clearErrors',
  'setValue',
  'getValues',
  'trigger',
  'setFocus',
  'resetField',
  'getFieldState',
  'watch',
])
const ARRAY_METHODS = new Set([
  'append',
  'prepend',
  'insert',
  'remove',
  'swap',
  'move',
  'update',
  'replace',
])
const MACRO_ONLY_TYPES = new Set([
  'FieldHandle',
  'FieldHandles',
  'FieldRef',
  'ArrayRowHandle',
  'ArrayFieldHandle',
  'ObjectFieldHandle',
  'MacroFormReturn',
])

export class MacroTransformError extends SyntaxError {
  constructor(code, message, { filename = 'fixture.tsx', loc = null } = {}) {
    const pos = loc ? ` (${filename}:${loc.start.line}:${loc.start.column + 1})` : ` (${filename})`
    super(`[${code}] ${message}${pos}`)
    this.name = 'MacroTransformError'
    this.code = code
    this.filename = filename
    this.loc = loc
  }
}

function getPropKeyName(prop) {
  if (t.isIdentifier(prop.key) && !prop.computed) return prop.key.name
  if (t.isStringLiteral(prop.key)) return prop.key.value
  return null
}

function segmentsToPathExpr(segments) {
  const hasDynamic = segments.some((s) => typeof s !== 'string')
  if (!hasDynamic) {
    return t.stringLiteral(segments.join('.'))
  }
  const quasis = []
  const expressions = []
  let currentText = ''
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]
    if (typeof seg === 'string') {
      currentText += (currentText.length > 0 || expressions.length > 0 ? '.' : '') + seg
    } else {
      const prefix = currentText + (currentText.length > 0 || expressions.length > 0 ? '.' : '')
      quasis.push(t.templateElement({ raw: prefix, cooked: prefix }, false))
      expressions.push(t.cloneNode(seg))
      currentText = ''
    }
  }
  quasis.push(t.templateElement({ raw: currentText, cooked: currentText }, true))
  return t.templateLiteral(quasis, expressions)
}

function segmentsToKey(segments) {
  return segments.map((s) => (typeof s === 'string' ? s : `\${${s.name}}`)).join('.')
}

function isLowercaseHtmlTag(tagName) {
  return /^[a-z]/.test(tagName)
}

function computeFileHash(filename, code) {
  // Content-dependent hash makes it mathematically impossible for consumer source
  // to collide with generated identifiers (typing the hash changes the hash).
  return crypto
    .createHash('sha256')
    .update(filename)
    .update('\0')
    .update(code)
    .digest('hex')
    .slice(0, 8)
}

export function transformSource(
  code,
  { filename = 'fixture.tsx', macroSource = MACRO_SOURCE } = {},
) {
  const ast = parser.parse(code, {
    sourceType: 'module',
    plugins: ['typescript', 'jsx'],
    sourceFilename: filename,
  })

  const fileHash = computeFileHash(filename, code)
  const ns = (label) => `rhf_${fileHash}_${label}`
  const fail = (errCode, message, node) => {
    throw new MacroTransformError(errCode, message, {
      filename,
      loc: node?.loc ?? null,
    })
  }

  let programScope = null
  let macroImportPath = null
  let useFormLocalName = null
  let errorMessageLocalName = null
  let controllerLocalName = null

  const rhfValueLocalNames = new Map()
  const rhfTypeLocalNames = new Map()
  const extraRhfValueImports = new Map()
  const extraRhfTypeImports = new Map()
  let standardSchemaResolverLocal = null
  let hasFieldHandleTypeRewrite = false

  function collectObjectPatternFields(pattern, prefixSegments, outMap) {
    for (const prop of pattern.properties) {
      if (t.isRestElement(prop)) {
        fail(
          'RHF_REST_FIELDS',
          'Rest destructuring on "fields" is not supported; destructure specific fields or use dot access ("fields.name").',
          prop,
        )
      }
      if (!t.isObjectProperty(prop)) continue
      if (prop.computed && !t.isStringLiteral(prop.key)) {
        fail(
          'RHF_DYNAMIC_DESTRUCTURE',
          'Computed property keys in "fields" destructuring cannot be resolved at build time.',
          prop,
        )
      }
      const keyName = getPropKeyName(prop)
      if (!keyName) {
        fail(
          'RHF_INVALID_FIELD_KEY',
          'Unsupported key in "fields" destructuring.',
          prop,
        )
      }
      const nextSegments = [...prefixSegments, keyName]
      if (t.isAssignmentPattern(prop.value)) {
        fail(
          'RHF_FIELD_DEFAULT_VALUE',
          `Default value on field handle "${nextSegments.join('.')}" is invalid; pass initial values via useForm({ defaultValues }).`,
          prop.value,
        )
      } else if (t.isIdentifier(prop.value)) {
        outMap.set(prop.value.name, nextSegments)
      } else if (t.isObjectPattern(prop.value)) {
        collectObjectPatternFields(prop.value, nextSegments, outMap)
      } else {
        fail(
          'RHF_UNSUPPORTED_FIELD_PATTERN',
          `Unsupported destructuring pattern for field "${nextSegments.join('.')}".`,
          prop.value,
        )
      }
    }
  }

  traverse(ast, {
    Program(progPath) {
      programScope = progPath.scope
    },
    ImportDeclaration(impPath) {
      const src = impPath.node.source.value
      if (src === macroSource) {
        macroImportPath = impPath
        for (const spec of impPath.node.specifiers) {
          if (!t.isImportSpecifier(spec)) continue
          const imported = t.isIdentifier(spec.imported)
            ? spec.imported.name
            : spec.imported.value
          const local = spec.local.name
          const isType = impPath.node.importKind === 'type' || spec.importKind === 'type'
          if (isType) {
            if (!MACRO_ONLY_TYPES.has(imported)) rhfTypeLocalNames.set(imported, local)
            continue
          }
          rhfValueLocalNames.set(imported, local)
          if (imported === 'useForm') useFormLocalName = local
          if (imported === 'ErrorMessage') errorMessageLocalName = local
          if (imported === 'Controller') controllerLocalName = local
        }
      } else if (src === 'react-hook-form') {
        for (const spec of impPath.node.specifiers) {
          if (!t.isImportSpecifier(spec)) continue
          const imported = t.isIdentifier(spec.imported)
            ? spec.imported.name
            : spec.imported.value
          const local = spec.local.name
          if (impPath.node.importKind === 'type' || spec.importKind === 'type') {
            rhfTypeLocalNames.set(imported, local)
          } else {
            rhfValueLocalNames.set(imported, local)
          }
        }
      }
    },
  })

  if (!macroImportPath) {
    return { code, changed: false }
  }

  function ensureRhfValueImport(importedName) {
    if (rhfValueLocalNames.has(importedName)) {
      return rhfValueLocalNames.get(importedName)
    }
    if (extraRhfValueImports.has(importedName)) {
      return extraRhfValueImports.get(importedName)
    }
    const localIdent = programScope.generateUidIdentifier(ns(importedName))
    extraRhfValueImports.set(importedName, localIdent.name)
    return localIdent.name
  }

  function ensureRhfTypeImport(importedName) {
    if (rhfTypeLocalNames.has(importedName)) {
      return rhfTypeLocalNames.get(importedName)
    }
    if (extraRhfTypeImports.has(importedName)) {
      return extraRhfTypeImports.get(importedName)
    }
    const localIdent = programScope.generateUidIdentifier(ns(importedName))
    extraRhfTypeImports.set(importedName, localIdent.name)
    return localIdent.name
  }

  function ensureStandardSchemaResolverImport() {
    if (!standardSchemaResolverLocal) {
      standardSchemaResolverLocal = programScope.generateUidIdentifier(
        ns('standardSchemaResolver'),
      ).name
    }
    return standardSchemaResolverLocal
  }

  // Rewrite FieldHandle<T> type annotations
  traverse(ast, {
    TSTypeReference(typePath) {
      if (t.isIdentifier(typePath.node.typeName, { name: 'FieldHandle' })) {
        hasFieldHandleTypeRewrite = true
        const propsTypeName = ensureRhfTypeImport('UseControllerProps')
        typePath.replaceWith(
          t.tsTypeReference(
            t.identifier(propsTypeName),
            t.tsTypeParameterInstantiation([
              t.tsTypeReference(
                t.identifier('Record'),
                t.tsTypeParameterInstantiation([t.tsStringKeyword(), t.tsAnyKeyword()]),
              ),
              t.tsStringKeyword(),
            ]),
          ),
        )
      }
    },
  })

  // Step 2: Analyze every useForm(...) call bound to the module import (ignoring shadowed locals)
  const formContexts = []

  traverse(ast, {
    CallExpression(callPath) {
      if (!useFormLocalName) return
      if (!t.isIdentifier(callPath.node.callee, { name: useFormLocalName })) return
      const binding = callPath.scope.getBinding(useFormLocalName)
      if (!binding || binding.kind !== 'module' || binding.path.parentPath !== macroImportPath) {
        return
      }

      const declaratorPath = callPath.parentPath
      if (!declaratorPath.isVariableDeclarator()) return
      const idPath = declaratorPath.get('id')

      // Check options object early so bare `const form = useForm({ schema })` still gets validated
      const arg0 = callPath.node.arguments[0]
      let hasSchemaOpt = false
      let hasResolverOpt = false
      let onSubmitExpr = null
      let onInvalidExpr = null
      let onInvalidPropNode = null
      let schemaPropNode = null

      if (t.isObjectExpression(arg0)) {
        for (const prop of arg0.properties) {
          if (!t.isObjectProperty(prop)) continue
          const keyName = getPropKeyName(prop)
          if (keyName === 'schema') {
            hasSchemaOpt = true
            schemaPropNode = prop
          } else if (keyName === 'resolver') {
            hasResolverOpt = true
          } else if (keyName === 'onSubmit') {
            onSubmitExpr = prop.value
          } else if (keyName === 'onInvalid') {
            onInvalidExpr = prop.value
            onInvalidPropNode = prop
          }
        }
      }

      if (hasSchemaOpt && hasResolverOpt) {
        fail(
          'RHF_SCHEMA_AND_RESOLVER',
          'Cannot pass both "schema" and "resolver" to useForm(); remove one of them.',
          schemaPropNode,
        )
      }
      if (onInvalidExpr && !onSubmitExpr) {
        fail(
          'RHF_ONINVALID_WITHOUT_ONSUBMIT',
          '"onInvalid" requires an "onSubmit" option in useForm().',
          onInvalidPropNode,
        )
      }

      const fnScopePath = callPath.getFunctionParent()
      if (!fnScopePath) return

      // Support bare `const form = useForm({ schema })` if no macro-only fields/submit/state are read;
      // fail fast if consumer tries to read `.fields`, `.submit`, or `.state` on a non-destructured return.
      if (idPath.isIdentifier()) {
        const varName = idPath.node.name
        const varBinding = fnScopePath.scope.getBinding(varName)
        if (varBinding) {
          for (const refPath of varBinding.referencePaths) {
            if (
              refPath.parentPath.isMemberExpression() &&
              refPath.parentPath.node.object === refPath.node &&
              !refPath.parentPath.node.computed &&
              t.isIdentifier(refPath.parentPath.node.property)
            ) {
              const prop = refPath.parentPath.node.property.name
              if (prop === 'fields' || prop === 'submit' || prop === 'state') {
                fail(
                  'RHF_NON_DESTRUCTURED_MACRO',
                  `Destructure "${prop}" directly from useForm() (e.g. const { ${prop} } = useForm(...)) instead of accessing "${varName}.${prop}".`,
                  refPath.parentPath.node,
                )
              }
            }
          }
        }
        if (hasSchemaOpt) {
          const resolverFn = ensureStandardSchemaResolverImport()
          arg0.properties = arg0.properties
            .filter((p) => !(t.isObjectProperty(p) && (getPropKeyName(p) === 'onSubmit' || getPropKeyName(p) === 'onInvalid')))
            .map((p) =>
              p === schemaPropNode
                ? t.objectProperty(
                    t.identifier('resolver'),
                    t.callExpression(t.identifier(resolverFn), [p.value]),
                  )
                : p,
            )
        }
        return
      }

      if (!idPath.isObjectPattern()) return

      const ctx = {
        callPath,
        declaratorPath,
        declStatementPath: declaratorPath.parentPath,
        fnScopePath,
        fnScope: fnScopePath.scope,
        fieldsRootId: null,
        fieldBindings: new Map(), // localName -> string[]
        submitId: null,
        submitPropNode: null,
        stateId: null,
        stateBindings: new Map(), // localName -> formStatePropName (for `state: { isSubmitting }`)
        methodBindings: new Map(), // localName -> rhfMethodName
        existingRHFKeys: new Map(), // rhfKey -> localName
        injectedRHFKeys: new Map(), // rhfKey -> generated localName
        hasRestDestructure: false,
        tempFormVarName: null,
        onSubmitExpr,
        onInvalidExpr,
        fieldArrays: new Map(),
        hoistedWatches: new Map(),
        hoistedFormStateVar: null,
        strippedLocalNames: new Set(),
        hasMacroUsage: Boolean(hasSchemaOpt || onSubmitExpr || onInvalidExpr),
      }

      if (t.isObjectExpression(arg0) && (hasSchemaOpt || onSubmitExpr || onInvalidExpr)) {
        const nextProps = []
        for (const prop of arg0.properties) {
          if (!t.isObjectProperty(prop)) {
            nextProps.push(prop)
            continue
          }
          const keyName = getPropKeyName(prop)
          if (keyName === 'schema') {
            const resolverFn = ensureStandardSchemaResolverImport()
            nextProps.push(
              t.objectProperty(
                t.identifier('resolver'),
                t.callExpression(t.identifier(resolverFn), [prop.value]),
              ),
            )
          } else if (keyName === 'onSubmit' || keyName === 'onInvalid') {
            continue
          } else {
            nextProps.push(prop)
          }
        }
        arg0.properties = nextProps
      }

      const keptProps = []
      for (const prop of idPath.node.properties) {
        if (t.isRestElement(prop)) {
          ctx.hasRestDestructure = true
          keptProps.push(prop)
          continue
        }
        if (!t.isObjectProperty(prop)) {
          keptProps.push(prop)
          continue
        }
        const keyName = getPropKeyName(prop)
        if (keyName === 'fields') {
          ctx.hasMacroUsage = true
          if (t.isIdentifier(prop.value)) {
            ctx.fieldsRootId = prop.value.name
            ctx.strippedLocalNames.add(prop.value.name)
          } else if (t.isObjectPattern(prop.value)) {
            collectObjectPatternFields(prop.value, [], ctx.fieldBindings)
            for (const name of ctx.fieldBindings.keys()) {
              ctx.strippedLocalNames.add(name)
            }
          } else {
            fail('RHF_INVALID_FIELDS_BINDING', 'Unsupported binding for "fields".', prop.value)
          }
          continue
        }
        if (keyName === 'submit') {
          if (!t.isIdentifier(prop.value)) {
            fail('RHF_INVALID_SUBMIT_BINDING', '"submit" must be bound to an identifier.', prop.value)
          }
          ctx.hasMacroUsage = true
          ctx.submitId = prop.value.name
          ctx.submitPropNode = prop
          ctx.strippedLocalNames.add(prop.value.name)
          continue
        }
        if (keyName === 'state') {
          ctx.hasMacroUsage = true
          if (t.isIdentifier(prop.value)) {
            ctx.stateId = prop.value.name
            ctx.strippedLocalNames.add(prop.value.name)
          } else if (t.isObjectPattern(prop.value)) {
            for (const sp of prop.value.properties) {
              if (!t.isObjectProperty(sp) || !t.isIdentifier(sp.value)) {
                fail(
                  'RHF_INVALID_STATE_BINDING',
                  'Destructuring "state" only supports simple property identifiers (e.g. state: { isSubmitting }).',
                  sp,
                )
              }
              const sKey = getPropKeyName(sp)
              if (!sKey) {
                fail('RHF_INVALID_STATE_BINDING', 'Invalid property in "state" destructuring.', sp)
              }
              ctx.stateBindings.set(sp.value.name, sKey)
              ctx.strippedLocalNames.add(sp.value.name)
            }
          } else {
            fail('RHF_INVALID_STATE_BINDING', 'Unsupported binding for "state".', prop.value)
          }
          continue
        }
        if (t.isIdentifier(prop.value)) {
          if (['register', 'control', 'handleSubmit'].includes(keyName)) {
            ctx.existingRHFKeys.set(keyName, prop.value.name)
          }
          if (FIELD_FOR_NAME_METHODS.has(keyName)) {
            ctx.methodBindings.set(prop.value.name, keyName)
          }
        }
        keptProps.push(prop)
      }

      if (ctx.submitId && !ctx.onSubmitExpr) {
        fail(
          'RHF_SUBMIT_WITHOUT_ONSUBMIT',
          '"submit" requires an "onSubmit" option in useForm({ onSubmit: ... }).',
          ctx.submitPropNode,
        )
      }

      if (!ctx.hasMacroUsage) return

      ctx.keptProps = keptProps
      formContexts.push(ctx)
    },
  })

  // Anti-collision accessor for RHF keys (`register`, `control`, `handleSubmit`).
  // Always destructures into local hashed identifiers so React Hook Form v8's
  // per-render method references (register, watch, getValues, etc.) stay React Compiler safe.
  function requireRHF(ctx, key) {
    if (ctx.existingRHFKeys.has(key)) {
      return t.identifier(ctx.existingRHFKeys.get(key))
    }
    if (ctx.hasRestDestructure && !ctx.tempFormVarName) {
      ctx.tempFormVarName = ctx.fnScope.generateUidIdentifier(ns('form')).name
    }
    if (!ctx.injectedRHFKeys.has(key)) {
      const uid = ctx.fnScope.generateUidIdentifier(ns(key))
      ctx.injectedRHFKeys.set(key, uid.name)
    }
    return t.identifier(ctx.injectedRHFKeys.get(key))
  }

  function ensureFieldArray(ctx, segments) {
    const key = segmentsToKey(segments)
    if (!ctx.fieldArrays.has(key)) {
      const uid = ctx.fnScope.generateUidIdentifier(
        ns(`arr_${key.replace(/[^a-zA-Z0-9_]/g, '_')}`),
      )
      requireRHF(ctx, 'control')
      ensureRhfValueImport('useFieldArray')
      ctx.fieldArrays.set(key, {
        varName: uid.name,
        pathExpr: segmentsToPathExpr(segments),
      })
    }
    return ctx.fieldArrays.get(key)
  }

  function resolveFieldExpr(node, ctx, rowBindings, { allowValueSegment = true } = {}) {
    if (t.isIdentifier(node)) {
      if (ctx.fieldBindings.has(node.name)) {
        return { segments: ctx.fieldBindings.get(node.name) }
      }
      return null
    }
    if (t.isMemberExpression(node)) {
      if (node.computed) {
        // Detect dynamic lookup on `fields[dyn]` or `row.fields[dyn]` and give an actionable error
        const objIsFieldsRoot =
          t.isIdentifier(node.object) && ctx.fieldsRootId && node.object.name === ctx.fieldsRootId
        const objResolved = !objIsFieldsRoot
          ? resolveFieldExpr(node.object, ctx, rowBindings, { allowValueSegment: true })
          : null
        if (objIsFieldsRoot || objResolved) {
          if (t.isStringLiteral(node.property)) {
            const base = objIsFieldsRoot ? [] : objResolved.segments
            return { segments: [...base, node.property.value] }
          }
          fail(
            'RHF_DYNAMIC_FIELD_PATH',
            'Dynamic computed field lookup cannot be compiled statically; use register(dynamicPath) directly.',
            node,
          )
        }
        return null
      }

      if (!t.isIdentifier(node.property)) return null
      const propName = node.property.name
      if (!allowValueSegment && propName === 'value') return null

      if (t.isIdentifier(node.object) && rowBindings.has(node.object.name)) {
        const rb = rowBindings.get(node.object.name)
        if (propName === 'field') {
          return { segments: [...rb.arraySegments, rb.indexIdent] }
        }
        return null
      }

      if (
        t.isMemberExpression(node.object) &&
        !node.object.computed &&
        t.isIdentifier(node.object.object) &&
        rowBindings.has(node.object.object.name) &&
        t.isIdentifier(node.object.property, { name: 'fields' })
      ) {
        const rb = rowBindings.get(node.object.object.name)
        return { segments: [...rb.arraySegments, rb.indexIdent, propName] }
      }

      if (t.isIdentifier(node.object) && ctx.fieldsRootId && node.object.name === ctx.fieldsRootId) {
        return { segments: [propName] }
      }

      const parentResolved = resolveFieldExpr(node.object, ctx, rowBindings, {
        allowValueSegment: true,
      })
      if (parentResolved) {
        return { segments: [...parentResolved.segments, propName] }
      }
    }
    return null
  }

  function exprMentionsStrippedHandle(node, ctx, rowBindings) {
    let found = null
    const visit = (n) => {
      if (!n || typeof n !== 'object' || found) return
      if (t.isIdentifier(n)) {
        if (ctx.strippedLocalNames.has(n.name) || rowBindings.has(n.name)) {
          found = n.name
        }
        return
      }
      for (const k of t.VISITOR_KEYS[n.type] ?? []) {
        const child = n[k]
        if (Array.isArray(child)) child.forEach(visit)
        else visit(child)
      }
    }
    visit(node)
    return found
  }

  // Step 3: Transform each form's function body
  for (const ctx of formContexts) {
    const rowBindings = new Map()

    // 3a. Dynamic list .map(...) and array methods (supports arbitrary nesting via RHF v8 <FieldArray>)
    const rowContexts = [] // ordered outer-to-inner so we can wrap nested arrays inside parent row JSX

    function findOwningRowForDynamicSegments(segments) {
      let lastDyn = null
      for (const s of segments) {
        if (typeof s !== 'string') lastDyn = s
      }
      if (!lastDyn) return null
      for (const rc of rowContexts) {
        if (rc.indexIdent === lastDyn) return rc
      }
      return null
    }

    function ensureArrayBinding(segments, callPath) {
      const hasDynamic = segments.some((s) => typeof s !== 'string')
      if (!hasDynamic) {
        return ensureFieldArray(ctx, segments)
      }
      const ownerRow = findOwningRowForDynamicSegments(segments)
      if (!ownerRow) {
        fail(
          'RHF_UNSUPPORTED_NESTED_ARRAY',
          `Cannot bind dynamic field array "${segmentsToKey(segments)}" outside its parent row JSX.`,
          callPath.node,
        )
      }
      const key = segmentsToKey(segments)
      if (!ownerRow.nestedArrays.has(key)) {
        const lastSeg = segments[segments.length - 1]
        const label = typeof lastSeg === 'string' ? lastSeg : 'nested'
        const uid = ownerRow.cbPath.scope.generateUidIdentifier(
          ns(`arr_${label.replace(/[^a-zA-Z0-9_]/g, '_')}`),
        )
        requireRHF(ctx, 'control')
        ensureRhfValueImport('FieldArray')
        ownerRow.nestedArrays.set(key, {
          varName: uid.name,
          pathExpr: segmentsToPathExpr(segments),
        })
      }
      return ownerRow.nestedArrays.get(key)
    }

    ctx.fnScopePath.traverse({
      CallExpression(callPath) {
        const callee = callPath.node.callee
        if (!t.isMemberExpression(callee) || callee.computed || !t.isIdentifier(callee.property)) {
          return
        }
        const methodName = callee.property.name

        if (methodName === 'map') {
          const resolved = resolveFieldExpr(callee.object, ctx, rowBindings)
          if (!resolved) return
          const cb = callPath.node.arguments[0]
          if (!t.isArrowFunctionExpression(cb) && !t.isFunctionExpression(cb)) {
            fail(
              'RHF_NON_INLINE_ARRAY_MAP',
              `"${segmentsToKey(resolved.segments)}.map(...)" requires an inline arrow/function callback so row field paths can be compiled statically.`,
              callPath.node,
            )
          }
          const rowParam = cb.params[0]
          if (!rowParam || !t.isIdentifier(rowParam)) {
            fail(
              'RHF_UNSUPPORTED_ROW_PARAM',
              `"${segmentsToKey(resolved.segments)}.map((row) => ...)" requires an identifier row parameter (do not destructure the row parameter).`,
              rowParam ?? cb,
            )
          }

          const arrInfo = ensureArrayBinding(resolved.segments, callPath)
          let indexParam = cb.params[1]
          if (!indexParam) {
            indexParam = callPath.scope.generateUidIdentifier(ns('i'))
            cb.params[1] = indexParam
          } else if (!t.isIdentifier(indexParam)) {
            fail(
              'RHF_UNSUPPORTED_INDEX_PARAM',
              'The second parameter of ".map((row, index) => ...)" must be an identifier.',
              indexParam,
            )
          }

          const cbPath = callPath.get('arguments.0')
          const rowCtx = {
            arraySegments: resolved.segments,
            indexIdent: indexParam,
            arrVarName: arrInfo.varName,
            cbPath,
            nestedArrays: new Map(),
          }
          rowBindings.set(rowParam.name, rowCtx)
          rowContexts.push(rowCtx)

          callPath.node.callee = t.memberExpression(
            t.memberExpression(t.identifier(arrInfo.varName), t.identifier('fields')),
            t.identifier('map'),
          )

          cbPath.traverse({
            MemberExpression(memPath) {
              if (
                !memPath.node.computed &&
                t.isIdentifier(memPath.node.object, { name: rowParam.name }) &&
                t.isIdentifier(memPath.node.property, { name: 'remove' })
              ) {
                if (
                  memPath.parentPath.isCallExpression() &&
                  memPath.parentPath.node.callee === memPath.node
                ) {
                  memPath.parentPath.replaceWith(
                    t.callExpression(
                      t.memberExpression(t.identifier(arrInfo.varName), t.identifier('remove')),
                      [t.cloneNode(indexParam)],
                    ),
                  )
                } else {
                  memPath.replaceWith(
                    t.arrowFunctionExpression(
                      [],
                      t.callExpression(
                        t.memberExpression(t.identifier(arrInfo.varName), t.identifier('remove')),
                        [t.cloneNode(indexParam)],
                      ),
                    ),
                  )
                }
              }
            },
          })
          return
        }

        if (ARRAY_METHODS.has(methodName)) {
          const resolved = resolveFieldExpr(callee.object, ctx, rowBindings)
          if (!resolved) return
          const arrInfo = ensureArrayBinding(resolved.segments, callPath)
          callPath.node.callee = t.memberExpression(
            t.identifier(arrInfo.varName),
            t.identifier(methodName),
          )
        }
      },
    })

    // Wrap inner children of any parent row JSX that uses nested dynamic field arrays in RHF v8 <FieldArray>
    // (preserving `key={row.key}` directly on the outer row element!)
    for (const rc of [...rowContexts].reverse()) {
      if (rc.nestedArrays.size === 0) continue
      const bodyNode = rc.cbPath.node.body
      let targetJsxEl = null
      if (t.isJSXElement(bodyNode)) {
        targetJsxEl = bodyNode
      } else if (t.isBlockStatement(bodyNode)) {
        const ret = bodyNode.body.find((stmt) => t.isReturnStatement(stmt))
        if (ret && t.isJSXElement(ret.argument)) {
          targetJsxEl = ret.argument
        }
      }
      if (!targetJsxEl) {
        fail(
          'RHF_NESTED_ARRAY_ROW_JSX',
          'A row containing a nested dynamic array must return a JSX element so <FieldArray> can wrap its children while preserving the row key.',
          rc.cbPath.node,
        )
      }

      const controlId = requireRHF(ctx, 'control')
      const fieldArrayTagName = ensureRhfValueImport('FieldArray')
      let wrappedChildren = targetJsxEl.children
      for (const nested of [...rc.nestedArrays.values()].reverse()) {
        const fragment = t.jsxFragment(
          t.jsxOpeningFragment(),
          t.jsxClosingFragment(),
          wrappedChildren,
        )
        const faEl = t.jsxElement(
          t.jsxOpeningElement(
            t.jsxIdentifier(fieldArrayTagName),
            [
              t.jsxAttribute(t.jsxIdentifier('control'), t.jsxExpressionContainer(controlId)),
              t.jsxAttribute(
                t.jsxIdentifier('name'),
                t.isStringLiteral(nested.pathExpr)
                  ? nested.pathExpr
                  : t.jsxExpressionContainer(nested.pathExpr),
              ),
              t.jsxAttribute(
                t.jsxIdentifier('render'),
                t.jsxExpressionContainer(
                  t.arrowFunctionExpression([t.identifier(nested.varName)], fragment),
                ),
              ),
            ],
            true,
          ),
          null,
          [],
          true,
        )
        wrappedChildren = [faEl]
      }
      targetJsxEl.children = wrappedChildren
    }

    // 3b. Transform field={...} on native inputs, ErrorMessage, Controller, and custom components
    ctx.fnScopePath.traverse({
      JSXOpeningElement(openingPath) {
        const tagNameNode = openingPath.node.name
        if (!t.isJSXIdentifier(tagNameNode)) return
        const tagName = tagNameNode.name

        const fieldAttrIndex = openingPath.node.attributes.findIndex(
          (a) => t.isJSXAttribute(a) && t.isJSXIdentifier(a.name, { name: 'field' }),
        )
        if (fieldAttrIndex === -1) return

        const fieldAttr = openingPath.node.attributes[fieldAttrIndex]
        if (!t.isJSXExpressionContainer(fieldAttr.value)) return
        const expr = fieldAttr.value.expression
        const resolved = resolveFieldExpr(expr, ctx, rowBindings, { allowValueSegment: true })

        if (!resolved) {
          const leaked = exprMentionsStrippedHandle(expr, ctx, rowBindings)
          if (leaked) {
            fail(
              'RHF_DYNAMIC_FIELD_HANDLE',
              `"field={...}" must be a static field handle (found dynamic expression referencing "${leaked}"). Render two separate elements conditionally instead.`,
              fieldAttr,
            )
          }
          return
        }

        const pathExpr = segmentsToPathExpr(resolved.segments)

        // Catch invalid native HTML elements like `<div field={email} />`
        if (isLowercaseHtmlTag(tagName) && !NATIVE_FIELD_TAGS.has(tagName)) {
          fail(
            'RHF_INVALID_NATIVE_ELEMENT',
            `"field={...}" is only valid on <input>, <select>, <textarea>, or custom components — not <${tagName}>.`,
            openingPath.node,
          )
        }

        if (NATIVE_FIELD_TAGS.has(tagName)) {
          // Reject combining `field={...}` and `{...register(...)}` on the same element
          const registerName = ctx.existingRHFKeys.get('register') ?? 'register'
          for (const attr of openingPath.node.attributes) {
            if (
              t.isJSXSpreadAttribute(attr) &&
              t.isCallExpression(attr.argument) &&
              t.isIdentifier(attr.argument.callee, { name: registerName })
            ) {
              fail(
                'RHF_DUPLICATE_REGISTER',
                'Do not combine "field={...}" and "{...register(...)}" on the same element.',
                attr,
              )
            }
          }

          const registerOpts = []
          let inputType = null
          const nextAttrs = []

          for (let i = 0; i < openingPath.node.attributes.length; i++) {
            const attr = openingPath.node.attributes[i]
            if (i === fieldAttrIndex) continue
            if (t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name)) {
              const attrName = attr.name.name
              if (attrName === 'type' && t.isStringLiteral(attr.value)) {
                inputType = attr.value.value
                nextAttrs.push(attr)
                continue
              }
              if (attrName === 'shouldUnregister') {
                const val =
                  attr.value === null
                    ? t.booleanLiteral(true)
                    : t.isJSXExpressionContainer(attr.value)
                      ? attr.value.expression
                      : t.booleanLiteral(true)
                registerOpts.push(t.objectProperty(t.identifier('shouldUnregister'), val))
                continue
              }
              if (attrName === 'deps' && t.isJSXExpressionContainer(attr.value)) {
                const depsExpr = attr.value.expression
                if (t.isArrayExpression(depsExpr)) {
                  const mapped = depsExpr.elements.map((el) => {
                    const r = el && resolveFieldExpr(el, ctx, rowBindings, { allowValueSegment: true })
                    return r ? segmentsToPathExpr(r.segments) : el
                  })
                  registerOpts.push(
                    t.objectProperty(t.identifier('deps'), t.arrayExpression(mapped)),
                  )
                } else {
                  const r = resolveFieldExpr(depsExpr, ctx, rowBindings, { allowValueSegment: true })
                  registerOpts.push(
                    t.objectProperty(
                      t.identifier('deps'),
                      r ? segmentsToPathExpr(r.segments) : depsExpr,
                    ),
                  )
                }
                continue
              }
            }
            nextAttrs.push(attr)
          }

          if (inputType === 'number' || inputType === 'range') {
            registerOpts.push(
              t.objectProperty(t.identifier('valueAsNumber'), t.booleanLiteral(true)),
            )
          } else if (inputType === 'date') {
            registerOpts.push(
              t.objectProperty(t.identifier('valueAsDate'), t.booleanLiteral(true)),
            )
          }

          const registerId = requireRHF(ctx, 'register')
          const args = registerOpts.length
            ? [pathExpr, t.objectExpression(registerOpts)]
            : [pathExpr]
          nextAttrs.push(t.jsxSpreadAttribute(t.callExpression(registerId, args)))
          openingPath.node.attributes = nextAttrs
          return
        }

        if (
          (errorMessageLocalName && tagName === errorMessageLocalName) ||
          (controllerLocalName && tagName === controllerLocalName) ||
          tagName === 'ErrorMessage' ||
          tagName === 'Controller'
        ) {
          const controlId = requireRHF(ctx, 'control')
          openingPath.node.attributes.splice(
            fieldAttrIndex,
            1,
            t.jsxAttribute(t.jsxIdentifier('control'), t.jsxExpressionContainer(controlId)),
            t.jsxAttribute(
              t.jsxIdentifier('name'),
              t.isStringLiteral(pathExpr) ? pathExpr : t.jsxExpressionContainer(pathExpr),
            ),
          )
          return
        }

        const controlId = requireRHF(ctx, 'control')
        fieldAttr.value = t.jsxExpressionContainer(
          t.objectExpression([
            t.objectProperty(
              t.identifier('control'),
              controlId,
              false,
              t.isIdentifier(controlId) && controlId.name === 'control',
            ),
            t.objectProperty(t.identifier('name'), pathExpr),
          ]),
        )
      },
    })

    // 3c. Transform `submit` references and field-for-name method calls
    ctx.fnScopePath.traverse({
      Identifier(idPath) {
        if (!ctx.submitId || idPath.node.name !== ctx.submitId) return
        if (!idPath.isReferencedIdentifier()) return
        if (idPath.parentPath.isObjectProperty() && idPath.parentPath.node.key === idPath.node) return

        const handleSubmitId = requireRHF(ctx, 'handleSubmit')
        const args = []
        if (ctx.onSubmitExpr) args.push(t.cloneNode(ctx.onSubmitExpr))
        if (ctx.onInvalidExpr) args.push(t.cloneNode(ctx.onInvalidExpr))
        idPath.replaceWith(t.callExpression(handleSubmitId, args))
      },
      CallExpression(callPath) {
        if (!t.isIdentifier(callPath.node.callee)) return
        const localName = callPath.node.callee.name
        if (!ctx.methodBindings.has(localName)) return
        const firstArg = callPath.node.arguments[0]
        if (!firstArg) return
        if (t.isArrayExpression(firstArg)) {
          firstArg.elements = firstArg.elements.map((el) => {
            const r = el && resolveFieldExpr(el, ctx, rowBindings, { allowValueSegment: true })
            return r ? segmentsToPathExpr(r.segments) : el
          })
          return
        }
        const resolved = resolveFieldExpr(firstArg, ctx, rowBindings, { allowValueSegment: true })
        if (resolved) {
          callPath.node.arguments[0] = segmentsToPathExpr(resolved.segments)
        }
      },
    })

    // 3d. Transform `<field>.value` reads into RHF v8 `<Watch>` (in JSX attrs & children) or `useWatch` (top-level)
    ctx.fnScopePath.traverse({
      JSXElement(elPath) {
        const watchReads = []
        const seenKeys = new Map()
        const attrPaths = elPath.get('openingElement.attributes')

        for (const attrPath of attrPaths) {
          attrPath.traverse({
            Function(fnPath) {
              fnPath.skip()
            },
            MemberExpression(memPath) {
              if (memPath.node.computed || !t.isIdentifier(memPath.node.property, { name: 'value' })) {
                return
              }
              if (
                memPath.parentPath.isMemberExpression() &&
                memPath.parentPath.node.object === memPath.node &&
                !memPath.parentPath.node.computed &&
                t.isIdentifier(memPath.parentPath.node.property, { name: 'value' })
              ) {
                return
              }
              const resolved = resolveFieldExpr(memPath.node.object, ctx, rowBindings, {
                allowValueSegment: true,
              })
              if (!resolved) return
              const key = segmentsToKey(resolved.segments)
              if (!seenKeys.has(key)) {
                const short = resolved.segments[resolved.segments.length - 1]
                const paramIdent = elPath.scope.generateUidIdentifier(
                  ns(`w_${typeof short === 'string' ? short : seenKeys.size}`),
                )
                seenKeys.set(key, { segments: resolved.segments, paramName: paramIdent.name })
              }
              watchReads.push({ memPath, key })
            },
          })
        }

        if (watchReads.length === 0) return

        // Also absorb any `.value` reads in the element's children (outside nested functions)
        // so `<button disabled={!email.value}>Send to {email.value}</button>` compiles to one `<Watch>`.
        for (const childPath of elPath.get('children')) {
          childPath.traverse({
            Function(fnPath) {
              fnPath.skip()
            },
            MemberExpression(memPath) {
              if (memPath.node.computed || !t.isIdentifier(memPath.node.property, { name: 'value' })) {
                return
              }
              if (
                memPath.parentPath.isMemberExpression() &&
                memPath.parentPath.node.object === memPath.node &&
                !memPath.parentPath.node.computed &&
                t.isIdentifier(memPath.parentPath.node.property, { name: 'value' })
              ) {
                return
              }
              const resolved = resolveFieldExpr(memPath.node.object, ctx, rowBindings, {
                allowValueSegment: true,
              })
              if (!resolved) return
              const key = segmentsToKey(resolved.segments)
              if (!seenKeys.has(key)) {
                const short = resolved.segments[resolved.segments.length - 1]
                const paramIdent = elPath.scope.generateUidIdentifier(
                  ns(`w_${typeof short === 'string' ? short : seenKeys.size}`),
                )
                seenKeys.set(key, { segments: resolved.segments, paramName: paramIdent.name })
              }
              watchReads.push({ memPath, key })
            },
          })
        }

        const entries = [...seenKeys.values()]
        for (const read of watchReads) {
          const info = seenKeys.get(read.key)
          read.memPath.replaceWith(t.identifier(info.paramName))
        }

        const controlId = requireRHF(ctx, 'control')
        const watchTagName = ensureRhfValueImport('Watch')

        let nameAttrValue
        let renderParam
        if (entries.length === 1) {
          const pathExpr = segmentsToPathExpr(entries[0].segments)
          nameAttrValue = t.isStringLiteral(pathExpr)
            ? pathExpr
            : t.jsxExpressionContainer(pathExpr)
          renderParam = t.identifier(entries[0].paramName)
        } else {
          nameAttrValue = t.jsxExpressionContainer(
            t.arrayExpression(entries.map((e) => segmentsToPathExpr(e.segments))),
          )
          renderParam = t.arrayPattern(entries.map((e) => t.identifier(e.paramName)))
        }

        const watchEl = t.jsxElement(
          t.jsxOpeningElement(
            t.jsxIdentifier(watchTagName),
            [
              t.jsxAttribute(t.jsxIdentifier('control'), t.jsxExpressionContainer(controlId)),
              t.jsxAttribute(t.jsxIdentifier('name'), nameAttrValue),
              t.jsxAttribute(
                t.jsxIdentifier('render'),
                t.jsxExpressionContainer(
                  t.arrowFunctionExpression([renderParam], t.cloneNode(elPath.node)),
                ),
              ),
            ],
            true,
          ),
          null,
          [],
          true,
        )

        elPath.replaceWith(watchEl)
        elPath.skip()
      },
      JSXExpressionContainer(containerPath) {
        if (containerPath.parentPath.isJSXAttribute()) return

        const watchReads = []
        const seenKeys = new Map()

        containerPath.traverse({
          MemberExpression(memPath) {
            if (memPath.node.computed || !t.isIdentifier(memPath.node.property, { name: 'value' })) {
              return
            }
            if (
              memPath.parentPath.isMemberExpression() &&
              memPath.parentPath.node.object === memPath.node &&
              !memPath.parentPath.node.computed &&
              t.isIdentifier(memPath.parentPath.node.property, { name: 'value' })
            ) {
              return
            }
            // Do not hijack `.value` inside an inline event handler nested inside JSX (let the non-JSX check error clearly!)
            let cur = memPath.parentPath
            while (cur && cur !== containerPath) {
              if (cur.isFunction()) return
              cur = cur.parentPath
            }

            const resolved = resolveFieldExpr(memPath.node.object, ctx, rowBindings, {
              allowValueSegment: true,
            })
            if (!resolved) return
            const key = segmentsToKey(resolved.segments)
            if (!seenKeys.has(key)) {
              const short = resolved.segments[resolved.segments.length - 1]
              const paramIdent = containerPath.scope.generateUidIdentifier(
                ns(`w_${typeof short === 'string' ? short : seenKeys.size}`),
              )
              seenKeys.set(key, { segments: resolved.segments, paramName: paramIdent.name })
            }
            watchReads.push({ memPath, key })
          },
        })

        if (watchReads.length === 0) return

        const entries = [...seenKeys.values()]
        for (const read of watchReads) {
          const info = seenKeys.get(read.key)
          read.memPath.replaceWith(t.identifier(info.paramName))
        }

        const controlId = requireRHF(ctx, 'control')
        const watchTagName = ensureRhfValueImport('Watch')

        let nameAttrValue
        let renderParam
        if (entries.length === 1) {
          const pathExpr = segmentsToPathExpr(entries[0].segments)
          nameAttrValue = t.isStringLiteral(pathExpr)
            ? pathExpr
            : t.jsxExpressionContainer(pathExpr)
          renderParam = t.identifier(entries[0].paramName)
        } else {
          nameAttrValue = t.jsxExpressionContainer(
            t.arrayExpression(entries.map((e) => segmentsToPathExpr(e.segments))),
          )
          renderParam = t.arrayPattern(entries.map((e) => t.identifier(e.paramName)))
        }

        const watchEl = t.jsxElement(
          t.jsxOpeningElement(
            t.jsxIdentifier(watchTagName),
            [
              t.jsxAttribute(t.jsxIdentifier('control'), t.jsxExpressionContainer(controlId)),
              t.jsxAttribute(t.jsxIdentifier('name'), nameAttrValue),
              t.jsxAttribute(
                t.jsxIdentifier('render'),
                t.jsxExpressionContainer(
                  t.arrowFunctionExpression([renderParam], containerPath.node.expression),
                ),
              ),
            ],
            true,
          ),
          null,
          [],
          true,
        )

        containerPath.replaceWith(watchEl)
        containerPath.skip()
      },
    })

    // Non-JSX `<field>.value` reads
    ctx.fnScopePath.traverse({
      MemberExpression(memPath) {
        if (memPath.node.computed || !t.isIdentifier(memPath.node.property, { name: 'value' })) {
          return
        }
        if (
          memPath.parentPath.isMemberExpression() &&
          memPath.parentPath.node.object === memPath.node &&
          !memPath.parentPath.node.computed &&
          t.isIdentifier(memPath.parentPath.node.property, { name: 'value' })
        ) {
          return
        }
        const resolved = resolveFieldExpr(memPath.node.object, ctx, rowBindings, {
          allowValueSegment: true,
        })
        if (!resolved) return

        let cur = memPath.parentPath
        while (cur && cur !== ctx.fnScopePath) {
          if (
            cur.isFunction() ||
            cur.isIfStatement() ||
            cur.isSwitchStatement() ||
            cur.isForStatement() ||
            cur.isWhileStatement()
          ) {
            fail(
              'RHF_VALUE_IN_CALLBACK_OR_BRANCH',
              `Cannot read "${segmentsToKey(resolved.segments)}.value" inside a nested function or conditional. Use getValues() or subscribe() instead.`,
              memPath.node,
            )
          }
          cur = cur.parentPath
        }

        const key = segmentsToKey(resolved.segments)
        if (!ctx.hoistedWatches.has(key)) {
          requireRHF(ctx, 'control')
          ensureRhfValueImport('useWatch')
          const uid = ctx.fnScope.generateUidIdentifier(
            ns(`watch_${key.replace(/[^a-zA-Z0-9_]/g, '_')}`),
          )
          ctx.hoistedWatches.set(key, {
            varName: uid.name,
            pathExpr: segmentsToPathExpr(resolved.segments),
          })
        }
        memPath.replaceWith(t.identifier(ctx.hoistedWatches.get(key).varName))
      },
    })

    // 3e. Transform `state.<prop>` (and destructured `state: { isSubmitting }`) into isolated `<FormState>` / `useFormState`
    const hasState = Boolean(ctx.stateId || ctx.stateBindings.size > 0)
    if (hasState) {
      const matchStateAccess = (path) => {
        if (
          ctx.stateId &&
          path.isMemberExpression() &&
          !path.node.computed &&
          t.isIdentifier(path.node.object, { name: ctx.stateId }) &&
          t.isIdentifier(path.node.property)
        ) {
          return path.node.property.name
        }
        if (
          path.isIdentifier() &&
          path.isReferencedIdentifier() &&
          ctx.stateBindings.has(path.node.name) &&
          !(path.parentPath.isObjectProperty() && path.parentPath.node.key === path.node)
        ) {
          return ctx.stateBindings.get(path.node.name)
        }
        return null
      }

      ctx.fnScopePath.traverse({
        JSXElement(elPath) {
          const stateProps = new Map()
          const matchedPaths = []
          const attrPaths = elPath.get('openingElement.attributes')

          for (const attrPath of attrPaths) {
            attrPath.traverse({
              enter(innerPath) {
                if (innerPath.isFunction()) {
                  innerPath.skip()
                  return
                }
                const propName = matchStateAccess(innerPath)
                if (!propName) return
                if (!stateProps.has(propName)) {
                  stateProps.set(propName, elPath.scope.generateUidIdentifier(ns(`fs_${propName}`)).name)
                }
                matchedPaths.push({ path: innerPath, propName })
                innerPath.skip()
              },
            })
          }

          if (matchedPaths.length === 0) return

          // Also absorb any `state.*` reads in the element's children (outside nested functions)
          // so `<button disabled={state.isSubmitting}>{state.isSubmitting ? '...' : 'Save'}</button>`
          // compiles into a single `<FormState>` boundary.
          for (const childPath of elPath.get('children')) {
            childPath.traverse({
              enter(innerPath) {
                if (innerPath.isFunction()) {
                  innerPath.skip()
                  return
                }
                const propName = matchStateAccess(innerPath)
                if (!propName) return
                if (!stateProps.has(propName)) {
                  stateProps.set(
                    propName,
                    elPath.scope.generateUidIdentifier(ns(`fs_${propName}`)).name,
                  )
                }
                matchedPaths.push({ path: innerPath, propName })
                innerPath.skip()
              },
            })
          }

          for (const m of matchedPaths) {
            m.path.replaceWith(t.identifier(stateProps.get(m.propName)))
          }

          const controlId = requireRHF(ctx, 'control')
          const formStateTagName = ensureRhfValueImport('FormState')

          const renderParam = t.objectPattern(
            [...stateProps.entries()].map(([orig, local]) =>
              t.objectProperty(t.identifier(orig), t.identifier(local), false, orig === local),
            ),
          )

          const formStateEl = t.jsxElement(
            t.jsxOpeningElement(
              t.jsxIdentifier(formStateTagName),
              [
                t.jsxAttribute(t.jsxIdentifier('control'), t.jsxExpressionContainer(controlId)),
                t.jsxAttribute(
                  t.jsxIdentifier('render'),
                  t.jsxExpressionContainer(
                    t.arrowFunctionExpression([renderParam], t.cloneNode(elPath.node)),
                  ),
                ),
              ],
              true,
            ),
            null,
            [],
            true,
          )

          elPath.replaceWith(formStateEl)
          elPath.skip()
        },
        JSXExpressionContainer(containerPath) {
          if (containerPath.parentPath.isJSXAttribute()) return
          const stateProps = new Map()
          const matchedPaths = []

          containerPath.traverse({
            enter(innerPath) {
              if (innerPath.isFunction()) {
                innerPath.skip()
                return
              }
              const propName = matchStateAccess(innerPath)
              if (!propName) return
              if (!stateProps.has(propName)) {
                stateProps.set(
                  propName,
                  containerPath.scope.generateUidIdentifier(ns(`fs_${propName}`)).name,
                )
              }
              matchedPaths.push({ path: innerPath, propName })
              innerPath.skip()
            },
          })

          if (matchedPaths.length === 0) return

          for (const m of matchedPaths) {
            m.path.replaceWith(t.identifier(stateProps.get(m.propName)))
          }

          const controlId = requireRHF(ctx, 'control')
          const formStateTagName = ensureRhfValueImport('FormState')

          const renderParam = t.objectPattern(
            [...stateProps.entries()].map(([orig, local]) =>
              t.objectProperty(t.identifier(orig), t.identifier(local), false, orig === local),
            ),
          )

          const formStateEl = t.jsxElement(
            t.jsxOpeningElement(
              t.jsxIdentifier(formStateTagName),
              [
                t.jsxAttribute(t.jsxIdentifier('control'), t.jsxExpressionContainer(controlId)),
                t.jsxAttribute(
                  t.jsxIdentifier('render'),
                  t.jsxExpressionContainer(
                    t.arrowFunctionExpression([renderParam], containerPath.node.expression),
                  ),
                ),
              ],
              true,
            ),
            null,
            [],
            true,
          )

          containerPath.replaceWith(formStateEl)
          containerPath.skip()
        },
      })

      // Non-JSX `state` reads: top-level -> hoisted `useFormState({ control })`, inside callback/branch -> error
      ctx.fnScopePath.traverse({
        enter(innerPath) {
          const propName = matchStateAccess(innerPath)
          if (!propName) return

          let cur = innerPath.parentPath
          while (cur && cur !== ctx.fnScopePath) {
            if (
              cur.isFunction() ||
              cur.isIfStatement() ||
              cur.isSwitchStatement() ||
              cur.isForStatement() ||
              cur.isWhileStatement()
            ) {
              fail(
                'RHF_STATE_IN_CALLBACK_OR_BRANCH',
                `Cannot read form state "${propName}" inside a nested function or conditional. Use formState or subscribe() instead.`,
                innerPath.node,
              )
            }
            cur = cur.parentPath
          }

          if (!ctx.hoistedFormStateVar) {
            requireRHF(ctx, 'control')
            ensureRhfValueImport('useFormState')
            ctx.hoistedFormStateVar = ctx.fnScope.generateUidIdentifier(ns('formState')).name
          }
          innerPath.replaceWith(
            t.memberExpression(t.identifier(ctx.hoistedFormStateVar), t.identifier(propName)),
          )
          innerPath.skip()
        },
      })
    }

    // 3f. Finalize `useForm` destructuring & insert hoisted hooks
    const hoistedStatements = []

    if (ctx.hasRestDestructure && ctx.tempFormVarName) {
      // Preserve 100% of RHF's return properties in `...rest` AND destructure injected keys
      // separately so RHF v8 method references remain React Compiler safe.
      const initCall = t.cloneNode(ctx.declaratorPath.node.init)
      ctx.declaratorPath.node.id = t.identifier(ctx.tempFormVarName)
      ctx.declaratorPath.node.init = initCall
      if (ctx.injectedRHFKeys.size > 0) {
        hoistedStatements.push(
          t.variableDeclaration('const', [
            t.variableDeclarator(
              t.objectPattern(
                [...ctx.injectedRHFKeys.entries()].map(([rhfKey, localName]) =>
                  t.objectProperty(
                    t.identifier(rhfKey),
                    t.identifier(localName),
                    false,
                    rhfKey === localName,
                  ),
                ),
              ),
              t.identifier(ctx.tempFormVarName),
            ),
          ]),
        )
      }
      hoistedStatements.push(
        t.variableDeclaration('const', [
          t.variableDeclarator(
            t.objectPattern(ctx.keptProps),
            t.identifier(ctx.tempFormVarName),
          ),
        ]),
      )
    } else {
      const finalProps = [...ctx.keptProps]
      for (const [rhfKey, localName] of ctx.injectedRHFKeys.entries()) {
        finalProps.push(
          t.objectProperty(
            t.identifier(rhfKey),
            t.identifier(localName),
            false,
            rhfKey === localName,
          ),
        )
      }
      ctx.declaratorPath.node.id = t.objectPattern(finalProps)
    }

    for (const arrInfo of ctx.fieldArrays.values()) {
      const controlId = requireRHF(ctx, 'control')
      const useFieldArrayFn = ensureRhfValueImport('useFieldArray')
      hoistedStatements.push(
        t.variableDeclaration('const', [
          t.variableDeclarator(
            t.identifier(arrInfo.varName),
            t.callExpression(t.identifier(useFieldArrayFn), [
              t.objectExpression([
                t.objectProperty(
                  t.identifier('control'),
                  controlId,
                  false,
                  t.isIdentifier(controlId) && controlId.name === 'control',
                ),
                t.objectProperty(t.identifier('name'), arrInfo.pathExpr),
              ]),
            ]),
          ),
        ]),
      )
    }

    for (const wInfo of ctx.hoistedWatches.values()) {
      const controlId = requireRHF(ctx, 'control')
      const useWatchFn = ensureRhfValueImport('useWatch')
      hoistedStatements.push(
        t.variableDeclaration('const', [
          t.variableDeclarator(
            t.identifier(wInfo.varName),
            t.callExpression(t.identifier(useWatchFn), [
              t.objectExpression([
                t.objectProperty(
                  t.identifier('control'),
                  controlId,
                  false,
                  t.isIdentifier(controlId) && controlId.name === 'control',
                ),
                t.objectProperty(t.identifier('name'), wInfo.pathExpr),
              ]),
            ]),
          ),
        ]),
      )
    }

    if (ctx.hoistedFormStateVar) {
      const controlId = requireRHF(ctx, 'control')
      const useFormStateFn = ensureRhfValueImport('useFormState')
      hoistedStatements.push(
        t.variableDeclaration('const', [
          t.variableDeclarator(
            t.identifier(ctx.hoistedFormStateVar),
            t.callExpression(t.identifier(useFormStateFn), [
              t.objectExpression([
                t.objectProperty(
                  t.identifier('control'),
                  controlId,
                  false,
                  t.isIdentifier(controlId) && controlId.name === 'control',
                ),
              ]),
            ]),
          ),
        ]),
      )
    }

    if (hoistedStatements.length > 0) {
      ctx.declStatementPath.insertAfter(hoistedStatements)
    }

    // 3g. Post-pass safety gate: fail at build time if ANY reference to a stripped macro binding escaped!
    // Guarantees zero silent runtime `ReferenceError`s.
    ctx.fnScopePath.scope.crawl()
    ctx.fnScopePath.traverse({
      Identifier(idPath) {
        if (!ctx.strippedLocalNames.has(idPath.node.name)) return
        if (!idPath.isReferencedIdentifier()) return
        // TypeScript type positions (e.g. `(email: string) => void`) are erased at runtime
        if (idPath.findParent((p) => p.isTSType() || p.isTSTypeAnnotation())) return
        // Ignore if shadowed by a closer binding inside a nested scope
        const b = idPath.scope.getBinding(idPath.node.name)
        if (b && b.scope !== ctx.fnScope) return
        fail(
          'RHF_ESCAPED_MACRO_HANDLE',
          `"${idPath.node.name}" is a compile-time handle and cannot be used as a runtime value here.`,
          idPath.node,
        )
      },
    })
  }

  // Step 4: Rewrite macro import -> pure 'react-hook-form' (+ optional aliased standardSchemaResolver)
  const keptSpecifiers = macroImportPath.node.specifiers.filter((spec) => {
    if (!t.isImportSpecifier(spec)) return true
    const imported = t.isIdentifier(spec.imported) ? spec.imported.name : spec.imported.value
    const isType = macroImportPath.node.importKind === 'type' || spec.importKind === 'type'
    if (isType && MACRO_ONLY_TYPES.has(imported)) return false
    return true
  })

  for (const [imported, local] of extraRhfValueImports.entries()) {
    keptSpecifiers.push(t.importSpecifier(t.identifier(local), t.identifier(imported)))
  }
  for (const [imported, local] of extraRhfTypeImports.entries()) {
    const spec = t.importSpecifier(t.identifier(local), t.identifier(imported))
    spec.importKind = 'type'
    keptSpecifiers.push(spec)
  }

  macroImportPath.node.source = t.stringLiteral('react-hook-form')
  macroImportPath.node.specifiers = keptSpecifiers

  if (standardSchemaResolverLocal) {
    macroImportPath.insertAfter(
      t.importDeclaration(
        [
          t.importSpecifier(
            t.identifier(standardSchemaResolverLocal),
            t.identifier('standardSchemaResolver'),
          ),
        ],
        t.stringLiteral('@hookform/resolvers/standard-schema'),
      ),
    )
  }

  const output = generate(
    ast,
    {
      retainLines: false,
      compact: false,
      sourceMaps: true,
      sourceFileName: filename,
    },
    code,
  )
  return {
    code: output.code,
    map: output.map,
    changed: true,
    hasFieldHandleTypeRewrite,
    fileHash,
  }
}
