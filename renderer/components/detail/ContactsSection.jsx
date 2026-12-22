import React from 'react'
import { ContactMail, ContactPhone, ExternalLink } from '../links.jsx'

function ContactItem({ c, a, onUnlink }) {
  const otherCount = (c.application_ids || []).filter(id => id !== a.id).length
  return (
    <li className="detail-contact">
      <div className="detail-contact-head">
        <div className="detail-contact-name">
          {c.name}
          {c.title ? <span className="panel-subtitle"> · {c.title}</span> : null}
          {c.company_id && c.company_id !== a.company_id && c.company_name ? <span className="panel-subtitle"> · {c.company_name}</span> : null}
        </div>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => onUnlink(c)} aria-label={`Verknüpfung mit ${c.name} lösen`}>
          Lösen
        </button>
      </div>
      <div className="detail-contact-links">
        <ContactMail value={c.email} />
        <ContactPhone value={c.phone} />
        {c.linkedin && <ExternalLink value={c.linkedin} label="LinkedIn" />}
      </div>
      {otherCount > 0 && (
        <div className="panel-subtitle">Auch verknüpft mit {otherCount === 1 ? 'einer weiteren Bewerbung' : `${otherCount} weiteren Bewerbungen`}.</div>
      )}
    </li>
  )
}

export default function ContactsSection({ a, contacts, onUnlink }) {
  return (
    <section className="detail-section">
      <h3 className="detail-section-title">Kontakte</h3>
      {contacts.length === 0 ? (
        <p className="panel-subtitle">Noch keine Kontakte.</p>
      ) : (
        <ul className="detail-contacts">
          {contacts.map(c => (
            <ContactItem key={c.id} c={c} a={a} onUnlink={onUnlink} />
          ))}
        </ul>
      )}
    </section>
  )
}
