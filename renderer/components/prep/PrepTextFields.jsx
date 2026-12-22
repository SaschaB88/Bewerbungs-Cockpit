import React from 'react'
import { MAX_PREP_TEXT_LENGTH } from '../../../src/interviewPrep.mjs'

export default function PrepTextFields({ form, setField, fid }) {
  return (
    <>
      <div className="form-row full">
        <label htmlFor={fid('questions')}>Fragen an die Firma:</label>
        <textarea
          id={fid('questions')}
          name="questions"
          rows={4}
          value={form.questions}
          onChange={setField}
          maxLength={MAX_PREP_TEXT_LENGTH}
          placeholder="z. B. Wie sieht die Einarbeitung aus?"
          autoFocus
        />
      </div>
      <div className="form-row">
        <label htmlFor={fid('salary')}>Gehaltsvorstellung:</label>
        <textarea
          id={fid('salary')}
          name="salary"
          rows={3}
          value={form.salary}
          onChange={setField}
          maxLength={MAX_PREP_TEXT_LENGTH}
          placeholder="z. B. 52.000–56.000 € brutto/Jahr"
        />
      </div>
      <div className="form-row">
        <label htmlFor={fid('travel')}>Anfahrt:</label>
        <textarea
          id={fid('travel')}
          name="travel"
          rows={3}
          value={form.travel}
          onChange={setField}
          maxLength={MAX_PREP_TEXT_LENGTH}
          placeholder="z. B. S-Bahn bis Hauptbahnhof, 30 Minuten vorher losfahren"
        />
      </div>
    </>
  )
}
