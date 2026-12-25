import React, { useEffect, useState } from 'react'
import { TEMPLATE_GROUPS, fillName, splitPlaceholders } from '../../src/emailTemplates.mjs'
import { userMessage } from '../../src/userMessage.mjs'
import { settingsApi } from '../api/settings.js'
import { systemApi } from '../api/system.js'
import { useToast } from '../appContext.js'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Icon from '../components/Icon.jsx'

const TEMPLATES = TEMPLATE_GROUPS.flatMap(group => group.templates)

// Name aus "Deine Angaben". Ohne ihn bleibt der Platzhalter stehen.
function useApplicantName() {
  const [name, setName] = useState('')
  useEffect(() => {
    let alive = true
    Promise.resolve(settingsApi.getSettings?.())
      .then(s => {
        if (alive) setName(s?.applicant_name || '')
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  return name
}

function TemplateText({ text }) {
  return splitPlaceholders(text).map((part, i) => (part.placeholder ? <mark key={i}>{part.text}</mark> : part.text))
}

function TemplateList({ selectedId, onSelect }) {
  return (
    <div className="template-list">
      {TEMPLATE_GROUPS.map(group => (
        <section key={group.title} aria-label={group.title}>
          <h2 className="template-group-title">{group.title}</h2>
          <ul>
            {group.templates.map(template => (
              <li key={template.id}>
                <button
                  type="button"
                  className={`nav-item ${template.id === selectedId ? 'active' : ''}`}
                  aria-current={template.id === selectedId ? 'true' : undefined}
                  onClick={() => onSelect(template.id)}
                >
                  {template.title}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function TemplateDetail({ template, name }) {
  const toast = useToast()
  const [error, setError] = useState(null)
  const subject = fillName(template.subject, name)
  const body = fillName(template.body, name)

  const copy = async (text, message) => {
    setError(null)
    try {
      await systemApi.copyText(text)
      toast(message)
    } catch (err) {
      setError(userMessage(err))
    }
  }

  return (
    <section className="panel template-detail" aria-labelledby="template-title">
      <div className="panel-header">
        <h2 id="template-title" className="panel-title">
          {template.title}
        </h2>
        <p className="panel-subtitle">{template.when}</p>
      </div>
      {template.hint && <p className="template-hint">{template.hint}</p>}
      <div className="template-part-head">
        <h3>Betreff</h3>
        <button type="button" className="btn" onClick={() => copy(subject, 'Betreff kopiert')}>
          <Icon name="copy" />
          Betreff kopieren
        </button>
      </div>
      <p className="template-text">
        <TemplateText text={subject} />
      </p>
      <div className="template-part-head">
        <h3>Text</h3>
        <button type="button" className="btn btn-primary" onClick={() => copy(body, 'Text kopiert')}>
          <Icon name="copy" />
          Text kopieren
        </button>
      </div>
      <p className="template-text">
        <TemplateText text={body} />
      </p>
      <ErrorMessage>{error}</ErrorMessage>
    </section>
  )
}

export default function EmailTemplatesPage() {
  const [selectedId, setSelectedId] = useState(TEMPLATES[0].id)
  const name = useApplicantName()
  const selected = TEMPLATES.find(template => template.id === selectedId)

  return (
    <div>
      <header>
        <h1>E-Mail-Vorlagen</h1>
        <p>Text kopieren, in dein E-Mail-Programm einfügen und die markierten Stellen in eckigen Klammern ersetzen.</p>
      </header>
      <div className="template-layout">
        <TemplateList selectedId={selectedId} onSelect={setSelectedId} />
        <TemplateDetail key={selectedId} template={selected} name={name} />
      </div>
    </div>
  )
}
