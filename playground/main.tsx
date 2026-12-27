import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'

// --- 11 Stress-Test Playground Cases ---
import { EmailForm, NestedDotForm } from '../fixtures/case1-basic'
import { BookingForm } from '../fixtures/case2-controlled'
import { NewsletterForm } from '../fixtures/case3-watch'
import { PassengersForm, TagsForm } from '../fixtures/case4-list'
import { RawRhfV8Form, SignUpForm } from '../fixtures/case5-server-state-parity'
import { CollisionStressTest } from '../fixtures/case6-collisions'
import { SecurityAndPlanForm } from '../fixtures/case7-crossfield-radio'
import { ImperativeActionsForm } from '../fixtures/case8-imperative'
import { OrderTransformForm } from '../fixtures/case9-transforms'
import { ArticleEditorForm } from '../fixtures/case10-provider-dirty'
import { TripManifestForm } from '../fixtures/case11-nested-array-attr-watch'
import { ConciseBookingForm, ZeroHookForm } from '../fixtures/case12-v02-ergonomics'

import src1 from '../fixtures/case1-basic.tsx?raw'
import src2 from '../fixtures/case2-controlled.tsx?raw'
import src3 from '../fixtures/case3-watch.tsx?raw'
import src4 from '../fixtures/case4-list.tsx?raw'
import src5 from '../fixtures/case5-server-state-parity.tsx?raw'
import src6 from '../fixtures/case6-collisions.tsx?raw'
import src7 from '../fixtures/case7-crossfield-radio.tsx?raw'
import src8 from '../fixtures/case8-imperative.tsx?raw'
import src9 from '../fixtures/case9-transforms.tsx?raw'
import src10 from '../fixtures/case10-provider-dirty.tsx?raw'
import src11 from '../fixtures/case11-nested-array-attr-watch.tsx?raw'
import src12 from '../fixtures/case12-v02-ergonomics.tsx?raw'

import out1 from '../tmp/compiled/case1-basic.tsx?raw'
import out2 from '../tmp/compiled/case2-controlled.tsx?raw'
import out3 from '../tmp/compiled/case3-watch.tsx?raw'
import out4 from '../tmp/compiled/case4-list.tsx?raw'
import out5 from '../tmp/compiled/case5-server-state-parity.tsx?raw'
import out6 from '../tmp/compiled/case6-collisions.tsx?raw'
import out7 from '../tmp/compiled/case7-crossfield-radio.tsx?raw'
import out8 from '../tmp/compiled/case8-imperative.tsx?raw'
import out9 from '../tmp/compiled/case9-transforms.tsx?raw'
import out10 from '../tmp/compiled/case10-provider-dirty.tsx?raw'
import out11 from '../tmp/compiled/case11-nested-array-attr-watch.tsx?raw'
import out12 from '../tmp/compiled/case12-v02-ergonomics.tsx?raw'

// --- 8 Side-by-Side RHF v8 Docs Mirror Pairs ---
import { QuickStartPlain } from '../docs-mirror/01-quick-start.plain'
import { QuickStartPaso } from '../docs-mirror/01-quick-start.paso'
import { SchemaValidationPlain } from '../docs-mirror/02-schema-validation.plain'
import { SchemaValidationPaso } from '../docs-mirror/02-schema-validation.paso'
import { ControllerPlain } from '../docs-mirror/03-controller.plain'
import { ControllerPaso } from '../docs-mirror/03-controller.paso'
import { WatchPlain } from '../docs-mirror/04-watch.plain'
import { WatchPaso } from '../docs-mirror/04-watch.paso'
import { FormStatePlain } from '../docs-mirror/05-formstate.plain'
import { FormStatePaso } from '../docs-mirror/05-formstate.paso'
import { ErrorMessagePlain } from '../docs-mirror/06-errormessage.plain'
import { ErrorMessagePaso } from '../docs-mirror/06-errormessage.paso'
import { FieldArrayPlain } from '../docs-mirror/07-fieldarray.plain'
import { FieldArrayPaso } from '../docs-mirror/07-fieldarray.paso'
import { FormProviderPlain } from '../docs-mirror/08-formprovider.plain'
import { FormProviderPaso } from '../docs-mirror/08-formprovider.paso'

import doc1Plain from '../docs-mirror/01-quick-start.plain.tsx?raw'
import doc1Paso from '../docs-mirror/01-quick-start.paso.tsx?raw'
import doc1Compiled from '../tmp/compiled-docs/01-quick-start.paso.tsx?raw'

import doc2Plain from '../docs-mirror/02-schema-validation.plain.tsx?raw'
import doc2Paso from '../docs-mirror/02-schema-validation.paso.tsx?raw'
import doc2Compiled from '../tmp/compiled-docs/02-schema-validation.paso.tsx?raw'

import doc3Plain from '../docs-mirror/03-controller.plain.tsx?raw'
import doc3Paso from '../docs-mirror/03-controller.paso.tsx?raw'
import doc3Compiled from '../tmp/compiled-docs/03-controller.paso.tsx?raw'

import doc4Plain from '../docs-mirror/04-watch.plain.tsx?raw'
import doc4Paso from '../docs-mirror/04-watch.paso.tsx?raw'
import doc4Compiled from '../tmp/compiled-docs/04-watch.paso.tsx?raw'

import doc5Plain from '../docs-mirror/05-formstate.plain.tsx?raw'
import doc5Paso from '../docs-mirror/05-formstate.paso.tsx?raw'
import doc5Compiled from '../tmp/compiled-docs/05-formstate.paso.tsx?raw'

import doc6Plain from '../docs-mirror/06-errormessage.plain.tsx?raw'
import doc6Paso from '../docs-mirror/06-errormessage.paso.tsx?raw'
import doc6Compiled from '../tmp/compiled-docs/06-errormessage.paso.tsx?raw'

import doc7Plain from '../docs-mirror/07-fieldarray.plain.tsx?raw'
import doc7Paso from '../docs-mirror/07-fieldarray.paso.tsx?raw'
import doc7Compiled from '../tmp/compiled-docs/07-fieldarray.paso.tsx?raw'

import doc8Plain from '../docs-mirror/08-formprovider.plain.tsx?raw'
import doc8Paso from '../docs-mirror/08-formprovider.paso.tsx?raw'
import doc8Compiled from '../tmp/compiled-docs/08-formprovider.paso.tsx?raw'

type LogFn = (label: string, payload: unknown) => void

type DocGuide = {
  id: string
  title: string
  rhfPath: string
  rhfUrl: string
  summary: string
  plainSource: string
  pasoSource: string
  compiledSource: string
  renderPlain: (log: LogFn) => React.ReactNode
  renderPaso: (log: LogFn) => React.ReactNode
}

const DOC_GUIDES: DocGuide[] = [
  {
    id: 'quick-start',
    title: '1. Quick Start',
    rhfPath: '/get-started#Quickstart',
    rhfUrl: 'https://react-hook-form.com/get-started#Quickstart',
    summary:
      'Zero-hook <Form schema={...}>{(f) => ...}</Form> with bind={f.email} and inline {f.email.error && <p>...</p>} — 1 import, compiles to useForm + standardSchemaResolver + register + ErrorMessage.',
    plainSource: doc1Plain,
    pasoSource: doc1Paso,
    compiledSource: doc1Compiled,
    renderPlain: (log) => <QuickStartPlain onSave={(d) => log('Plain RHF v8 · QuickStart', d)} />,
    renderPaso: (log) => <QuickStartPaso onSave={(d) => log('paso-inferior · QuickStart', d)} />,
  },
  {
    id: 'schema-validation',
    title: '2. Schema Validation & Numbers',
    rhfPath: '/get-started#SchemaValidation',
    rhfUrl: 'https://react-hook-form.com/get-started#SchemaValidation',
    summary:
      'Pass any Standard Schema (Zod, Valibot, ArkType) via schema. Native <input type="number" field={age} /> automatically emits { valueAsNumber: true }.',
    plainSource: doc2Plain,
    pasoSource: doc2Paso,
    compiledSource: doc2Compiled,
    renderPlain: (log) => (
      <SchemaValidationPlain onSave={(d) => log('Plain RHF v8 · SchemaValidation', d)} />
    ),
    renderPaso: (log) => (
      <SchemaValidationPaso onSave={(d) => log('paso-inferior · SchemaValidation', d)} />
    ),
  },
  {
    id: 'controller',
    title: '3. Controller (Custom Widgets)',
    rhfPath: '/docs/usecontroller/controller',
    rhfUrl: 'https://react-hook-form.com/docs/usecontroller/controller',
    summary:
      'Direct <f.priority as={PriorityPicker} /> kills the 10-line <Controller render={...} /> wrapper while keeping strict TypeScript prop checking and 100% consumer-owned markup.',
    plainSource: doc3Plain,
    pasoSource: doc3Paso,
    compiledSource: doc3Compiled,
    renderPlain: (log) => <ControllerPlain onSave={(d) => log('Plain RHF v8 · Controller', d)} />,
    renderPaso: (log) => <ControllerPaso onSave={(d) => log('paso-inferior · Controller', d)} />,
  },
  {
    id: 'watch',
    title: '4. Watch & Conditional Fields',
    rhfPath: '/docs/usewatch/watch',
    rhfUrl: 'https://react-hook-form.com/docs/usewatch/watch',
    summary:
      'Read hasPhone.value and phone.value directly in JSX — the compiler wraps only those expressions in RHF v8 <Watch>, avoiding root watch() full-form re-renders.',
    plainSource: doc4Plain,
    pasoSource: doc4Paso,
    compiledSource: doc4Compiled,
    renderPlain: (log) => <WatchPlain onSave={(d) => log('Plain RHF v8 · Watch', d)} />,
    renderPaso: (log) => <WatchPaso onSave={(d) => log('paso-inferior · Watch', d)} />,
  },
  {
    id: 'formstate',
    title: '5. FormState Subscriptions',
    rhfPath: '/docs/useformstate/formstate',
    rhfUrl: 'https://react-hook-form.com/docs/useformstate/formstate',
    summary:
      'Read f.isDirty and f.isSubmitting inline on the flat handle — each JSX node compiles into its own RHF v8 <FormState> boundary without subscribing the parent component.',
    plainSource: doc5Plain,
    pasoSource: doc5Paso,
    compiledSource: doc5Compiled,
    renderPlain: (log) => (
      <FormStatePlain
        onSave={async (d) => {
          await new Promise((r) => setTimeout(r, 350))
          log('Plain RHF v8 · FormState', d)
        }}
      />
    ),
    renderPaso: (log) => (
      <FormStatePaso
        onSave={async (d) => {
          await new Promise((r) => setTimeout(r, 350))
          log('paso-inferior · FormState', d)
        }}
      />
    ),
  },
  {
    id: 'errormessage',
    title: '6. ErrorMessage',
    rhfPath: '/docs/useformstate/errormessage',
    rhfUrl: 'https://react-hook-form.com/docs/useformstate/errormessage',
    summary:
      'Write {f.username.error && <p>{f.username.error}</p>} inline — compiles directly into RHF v8 <ErrorMessage> with zero ErrorMessage import.',
    plainSource: doc6Plain,
    pasoSource: doc6Paso,
    compiledSource: doc6Compiled,
    renderPlain: (log) => (
      <ErrorMessagePlain onSave={(d) => log('Plain RHF v8 · ErrorMessage', d)} />
    ),
    renderPaso: (log) => (
      <ErrorMessagePaso onSave={(d) => log('paso-inferior · ErrorMessage', d)} />
    ),
  },
  {
    id: 'fieldarray',
    title: '7. FieldArray (Dynamic Lists)',
    rhfPath: '/docs/usefieldarray/fieldarray',
    rhfUrl: 'https://react-hook-form.com/docs/usefieldarray/fieldarray',
    summary:
      'Map directly over f.tasks.map((row) => ...) with row.key, bind={row.title}, row.title.error, row.remove, and f.tasks.append(...). Zero string template paths.',
    plainSource: doc7Plain,
    pasoSource: doc7Paso,
    compiledSource: doc7Compiled,
    renderPlain: (log) => <FieldArrayPlain onSave={(d) => log('Plain RHF v8 · FieldArray', d)} />,
    renderPaso: (log) => <FieldArrayPaso onSave={(d) => log('paso-inferior · FieldArray', d)} />,
  },
  {
    id: 'formprovider',
    title: '8. FormProvider & Context',
    rhfPath: '/docs/formprovider',
    rhfUrl: 'https://react-hook-form.com/docs/formprovider',
    summary:
      'Pass <FormProvider bind={f}> (zero {...methods} spread!) and mix standard useFormContext() children seamlessly in the same tree.',
    plainSource: doc8Plain,
    pasoSource: doc8Paso,
    compiledSource: doc8Compiled,
    renderPlain: (log) => (
      <FormProviderPlain onSave={(d) => log('Plain RHF v8 · FormProvider', d)} />
    ),
    renderPaso: (log) => (
      <FormProviderPaso onSave={(d) => log('paso-inferior · FormProvider', d)} />
    ),
  },
]

type Demo = {
  id: string
  title: string
  source: string
  compiled: string
  render: (log: LogFn) => React.ReactNode
}

const DEMOS: Demo[] = [
  {
    id: 'case1',
    title: '1. Native inputs & dot-access',
    source: src1,
    compiled: out1,
    render: (log) => (
      <>
        <h4>Destructured</h4>
        <EmailForm save={(d) => log('EmailForm', d)} />
        <h4>Nested dot-access</h4>
        <NestedDotForm save={(d) => log('NestedDotForm', d)} />
      </>
    ),
  },
  {
    id: 'case2',
    title: '2. Controlled widgets',
    source: src2,
    compiled: out2,
    render: (log) => <BookingForm save={(d) => log('BookingForm', d)} />,
  },
  {
    id: 'case3',
    title: '3. Watch & conditional',
    source: src3,
    compiled: out3,
    render: (log) => <NewsletterForm save={(d) => log('NewsletterForm', d)} />,
  },
  {
    id: 'case4',
    title: '4. Dynamic lists (obj + flat)',
    source: src4,
    compiled: out4,
    render: (log) => (
      <>
        <h4>Passengers</h4>
        <PassengersForm save={(d) => log('PassengersForm', d)} />
        <h4>Flat tags (v8)</h4>
        <TagsForm save={(d) => log('TagsForm', d)} />
      </>
    ),
  },
  {
    id: 'case5',
    title: '5. FormState, server error & parity',
    source: src5,
    compiled: out5,
    render: (log) => (
      <>
        <h4>Macro form</h4>
        <SignUpForm
          signUpApi={async (d) => {
            await new Promise((r) => setTimeout(r, 400))
            log('SignUpForm', d)
            return { ok: false, message: 'Demo server error: already taken' }
          }}
          onInvalid={() => log('SignUpForm', 'onInvalid triggered')}
        />
        <h4>Raw RHF v8 in same file</h4>
        <RawRhfV8Form save={(d) => log('RawRhfV8Form', d)} />
      </>
    ),
  },
  {
    id: 'case6',
    title: '6. Anti-collision stress',
    source: src6,
    compiled: out6,
    render: (log) => (
      <CollisionStressTest
        saveBilling={(d) => log('Billing', d)}
        saveShipping={(d) => log('Shipping', d)}
      />
    ),
  },
  {
    id: 'case7',
    title: '7. Cross-field deps & radios',
    source: src7,
    compiled: out7,
    render: (log) => <SecurityAndPlanForm save={(d) => log('SecurityAndPlanForm', d)} />,
  },
  {
    id: 'case8',
    title: '8. Imperative field methods',
    source: src8,
    compiled: out8,
    render: (log) => (
      <ImperativeActionsForm
        save={(d) => log('ImperativeActionsForm', d)}
        onInspect={(email) => log('getValues(email)', email)}
      />
    ),
  },
  {
    id: 'case9',
    title: '9. Schema input vs output',
    source: src9,
    compiled: out9,
    render: (log) => <OrderTransformForm save={(d) => log('OrderTransformForm', d)} />,
  },
  {
    id: 'case10',
    title: '10. FormProvider & state.isDirty',
    source: src10,
    compiled: out10,
    render: (log) => <ArticleEditorForm save={(d) => log('ArticleEditorForm', d)} />,
  },
  {
    id: 'case11',
    title: '11. Nested FieldArray & attr Watch',
    source: src11,
    compiled: out11,
    render: (log) => <TripManifestForm save={(d) => log('TripManifestForm', d)} />,
  },
  {
    id: 'case12',
    title: '12. Concise v0.2 macros & <Form>',
    source: src12,
    compiled: out12,
    render: (log) => (
      <>
        <h4>Flat handle + bind + valueProp + .error</h4>
        <ConciseBookingForm onSave={(d) => log('ConciseBookingForm', d)} />
        <h4>Zero-hook &lt;Form&gt;</h4>
        <ZeroHookForm onSave={(d) => log('ZeroHookForm', d)} />
      </>
    ),
  },
]

type CodeView = 'side-by-side' | 'plain' | 'paso' | 'compiled'
type Section = 'docs' | 'cases'

function countLines(code: string) {
  return code.trim().split('\n').length
}

function handleTabKeyDown<T extends string>(
  e: React.KeyboardEvent,
  options: readonly T[],
  current: T,
  onSelect: (next: T) => void,
) {
  const idx = options.indexOf(current)
  if (idx < 0) return
  if (e.key === 'ArrowRight') {
    e.preventDefault()
    onSelect(options[(idx + 1) % options.length]!)
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault()
    onSelect(options[(idx - 1 + options.length) % options.length]!)
  } else if (e.key === 'Home') {
    e.preventDefault()
    onSelect(options[0]!)
  } else if (e.key === 'End') {
    e.preventDefault()
    onSelect(options[options.length - 1]!)
  }
}

const CODE_VIEW_OPTIONS: readonly { id: CodeView; label: string }[] = [
  { id: 'side-by-side', label: 'Side-by-side' },
  { id: 'plain', label: 'Plain RHF v8' },
  { id: 'paso', label: 'With paso-inferior' },
  { id: 'compiled', label: 'Compiled output' },
]

function App() {
  const [section, setSection] = useState<Section>('docs')
  const [selectedDocId, setSelectedDocId] = useState(DOC_GUIDES[0]!.id)
  const [selectedCaseId, setSelectedCaseId] = useState(DEMOS[0]!.id)
  const [codeView, setCodeView] = useState<CodeView>('side-by-side')
  const [events, setEvents] = useState<string[]>([])

  const activeDoc = DOC_GUIDES.find((d) => d.id === selectedDocId) ?? DOC_GUIDES[0]!
  const activeCase = DEMOS.find((d) => d.id === selectedCaseId) ?? DEMOS[0]!

  const log: LogFn = (label, payload) => {
    setEvents((prev) => [`${label}: ${JSON.stringify(payload)}`, ...prev.slice(0, 9)])
  }

  const plainLines = countLines(activeDoc.plainSource)
  const pasoLines = countLines(activeDoc.pasoSource)
  const lineDiff = plainLines - pasoLines

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <h1>@everything-dies/paso-inferior</h1>
          <span className="sub">Zero-runtime build-time field bindings for React Hook Form v8</span>
        </div>
        <div className="topbar-links">
          <a
            href="https://everything-dies.github.io/paso-inferior-docs/"
            target="_blank"
            rel="noreferrer"
          >
            Full RHF Docs Mirror ↗
          </a>
          <a href="https://github.com/everything-dies/paso-inferior" target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a
            href="https://www.npmjs.com/package/@everything-dies/paso-inferior"
            target="_blank"
            rel="noreferrer"
          >
            npm
          </a>
          <a
            href="https://github.com/orgs/react-hook-form/discussions/14244"
            target="_blank"
            rel="noreferrer"
          >
            RHF Discussion #14244
          </a>
        </div>
      </header>

      <div
        className="tablist"
        role="tablist"
        aria-label="Workspace sections"
        {...({ focusgroup: 'tablist nomemory' } as Record<string, string>)}
      >
        <button
          type="button"
          role="tab"
          id="tab-docs"
          aria-selected={section === 'docs'}
          tabIndex={section === 'docs' ? 0 : -1}
          onClick={() => setSection('docs')}
          onKeyDown={(e) => handleTabKeyDown(e, ['docs', 'cases'], section, setSection)}
          {...(section === 'docs' ? ({ focusgroupstart: '' } as Record<string, string>) : {})}
        >
          RHF v8 Docs Mirror ({DOC_GUIDES.length} guides)
        </button>
        <button
          type="button"
          role="tab"
          id="tab-cases"
          aria-selected={section === 'cases'}
          tabIndex={section === 'cases' ? 0 : -1}
          onClick={() => setSection('cases')}
          onKeyDown={(e) => handleTabKeyDown(e, ['docs', 'cases'], section, setSection)}
          {...(section === 'cases' ? ({ focusgroupstart: '' } as Record<string, string>) : {})}
        >
          Playground Stress Cases ({DEMOS.length})
        </button>
      </div>

      {section === 'docs' ? (
        <div role="tabpanel" aria-labelledby="tab-docs" className="layout">
          <nav aria-label="RHF v8 Documentation Guides">
            <h3>RHF v8 Guides</h3>
            {DOC_GUIDES.map((guide) => (
              <button
                key={guide.id}
                type="button"
                aria-current={guide.id === activeDoc.id ? 'true' : undefined}
                onClick={() => setSelectedDocId(guide.id)}
              >
                {guide.title}
              </button>
            ))}
            <p className="footnote">
              Unofficial comparison mirror aligned to{' '}
              <a
                href="https://github.com/react-hook-form/documentation/commit/5c3365865f4b81e5b9d4af1019ff5af1c19d6059"
                target="_blank"
                rel="noreferrer"
              >
                react-hook-form/documentation@5c33658
              </a>
              .
            </p>
          </nav>

          <main>
            <div className="card">
              <div className="doc-header">
                <h2>{activeDoc.title}</h2>
                <div className="meta-row">
                  <a href={activeDoc.rhfUrl} target="_blank" rel="noreferrer">
                    Official RHF doc: {activeDoc.rhfPath} ↗
                  </a>
                  <span className="badge">Plain: {plainLines} LOC</span>
                  <span className="badge">paso-inferior: {pasoLines} LOC</span>
                  {lineDiff > 0 && (
                    <span className="badge delta">−{lineDiff} lines</span>
                  )}
                </div>
              </div>
              <p style={{ color: 'var(--muted)', marginBottom: 12 }}>{activeDoc.summary}</p>

              <div className="preview-grid">
                <div className="preview-box">
                  <h4>Live · Plain RHF v8</h4>
                  {activeDoc.renderPlain(log)}
                </div>
                <div className="preview-box">
                  <h4>Live · Compiled paso-inferior</h4>
                  {activeDoc.renderPaso(log)}
                </div>
              </div>
            </div>

            <div className="card">
              <div className="toolbar">
                <strong>Code comparison (global toggle)</strong>
                <div
                  className="tablist"
                  role="tablist"
                  aria-label="Code comparison mode"
                  {...({ focusgroup: 'tablist nomemory' } as Record<string, string>)}
                >
                  {CODE_VIEW_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={codeView === opt.id}
                      tabIndex={codeView === opt.id ? 0 : -1}
                      onClick={() => setCodeView(opt.id)}
                      onKeyDown={(e) =>
                        handleTabKeyDown(
                          e,
                          CODE_VIEW_OPTIONS.map((o) => o.id),
                          codeView,
                          setCodeView,
                        )
                      }
                      {...(codeView === opt.id
                        ? ({ focusgroupstart: '' } as Record<string, string>)
                        : {})}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {codeView === 'side-by-side' && (
                <div className="code-grid">
                  <div>
                    <div className="code-head">
                      <h3>Plain React Hook Form v8</h3>
                      <span className="badge">{plainLines} lines</span>
                    </div>
                    <pre>{activeDoc.plainSource}</pre>
                  </div>
                  <div>
                    <div className="code-head">
                      <h3>With @everything-dies/paso-inferior</h3>
                      <span className="badge">{pasoLines} lines</span>
                    </div>
                    <pre>{activeDoc.pasoSource}</pre>
                  </div>
                </div>
              )}

              {codeView === 'plain' && (
                <div className="code-grid single">
                  <div>
                    <div className="code-head">
                      <h3>Plain React Hook Form v8</h3>
                      <span className="badge">{plainLines} lines</span>
                    </div>
                    <pre>{activeDoc.plainSource}</pre>
                  </div>
                </div>
              )}

              {codeView === 'paso' && (
                <div className="code-grid single">
                  <div>
                    <div className="code-head">
                      <h3>With @everything-dies/paso-inferior</h3>
                      <span className="badge">{pasoLines} lines</span>
                    </div>
                    <pre>{activeDoc.pasoSource}</pre>
                  </div>
                </div>
              )}

              {codeView === 'compiled' && (
                <div className="code-grid single">
                  <div>
                    <div className="code-head">
                      <h3>Compiled output (pure RHF v8, 0 B macro runtime)</h3>
                      <span className="badge">{countLines(activeDoc.compiledSource)} lines</span>
                    </div>
                    <pre>{activeDoc.compiledSource}</pre>
                  </div>
                </div>
              )}
            </div>

            <div className="card">
              <strong>Submit / event log (both live forms write here):</strong>
              <pre className="output" style={{ marginTop: 8 }}>
                {events.length ? events.join('\n') : '(submit either live form above)'}
              </pre>
            </div>
          </main>
        </div>
      ) : (
        <div role="tabpanel" aria-labelledby="tab-cases" className="layout">
          <nav aria-label="Stress Cases">
            <h3>11 Stress Cases</h3>
            {DEMOS.map((demo) => (
              <button
                key={demo.id}
                type="button"
                aria-current={demo.id === activeCase.id ? 'true' : undefined}
                onClick={() => setSelectedCaseId(demo.id)}
              >
                {demo.title}
              </button>
            ))}
          </nav>
          <main>
            <div className="card">
              <h2 style={{ marginTop: 0 }}>{activeCase.title}</h2>
              {activeCase.render(log)}
            </div>
            <div className="card">
              <strong>Submit / event log:</strong>
              <pre className="output" style={{ marginTop: 8 }}>
                {events.length ? events.join('\n') : '(interact with the form)'}
              </pre>
            </div>
            <div className="code-grid">
              <div className="card">
                <h3 style={{ marginTop: 0 }}>We write</h3>
                <pre>{activeCase.source}</pre>
              </div>
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Compiles to (pure RHF v8)</h3>
                <pre>{activeCase.compiled}</pre>
              </div>
            </div>
          </main>
        </div>
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
