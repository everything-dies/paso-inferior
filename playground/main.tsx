import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'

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

type Demo = {
  id: string
  title: string
  source: string
  compiled: string
  render: (log: (label: string, payload: unknown) => void) => React.ReactNode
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
]

function Playground() {
  const [selectedId, setSelectedId] = useState(DEMOS[0].id)
  const [events, setEvents] = useState<string[]>([])
  const active = DEMOS.find((d) => d.id === selectedId) ?? DEMOS[0]

  const log = (label: string, payload: unknown) => {
    setEvents((prev) => [`${label}: ${JSON.stringify(payload)}`, ...prev.slice(0, 9)])
  }

  return (
    <div className="layout">
      <nav aria-label="Cases">
        <h3 style={{ margin: '0 0 8px' }}>paso-inferior</h3>
        {DEMOS.map((demo) => (
          <button
            key={demo.id}
            type="button"
            aria-current={demo.id === active.id ? 'true' : undefined}
            onClick={() => setSelectedId(demo.id)}
          >
            {demo.title}
          </button>
        ))}
      </nav>
      <main>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>{active.title}</h2>
          {active.render(log)}
        </div>
        <div className="card">
          <strong>Submit / event log:</strong>
          <pre className="output">{events.length ? events.join('\n') : '(interact with the form)'}</pre>
        </div>
        <div className="code-grid">
          <div className="card">
            <h3 style={{ marginTop: 0 }}>We write</h3>
            <pre>{active.source}</pre>
          </div>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Compiles to (pure RHF v8)</h3>
            <pre>{active.compiled}</pre>
          </div>
        </div>
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Playground />)
