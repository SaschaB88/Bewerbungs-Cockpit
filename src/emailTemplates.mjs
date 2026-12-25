// Textvorlagen für E-Mails rund um die Bewerbung (N5). Die App zeigt sie nur an
// und kopiert sie; verschickt wird im E-Mail-Programm des Benutzers.
//
// Platzhalter stehen in eckigen Klammern. [Dein Name] ersetzt fillName, sobald
// in den Einstellungen ein Name steht.
//
// Rein (kein Electron), damit testbar.

const NAME_PLACEHOLDER = '[Dein Name]'
const GREETING = 'Guten Tag [Frau/Herr Nachname],'
const CLOSING = `Mit freundlichen Grüßen\n${NAME_PLACEHOLDER}`

// Hinweis bei Schritten, die Folgen für Leistungen vom Amt haben können.
const BENEFITS_HINT =
  'Bekommst du Arbeitslosengeld oder Grundsicherung? Sprich vorher mit deiner Ansprechperson beim Amt. Ohne wichtigen Grund kann dieser Schritt zu einer Sperrzeit oder Kürzung führen.'

const mail = (...paragraphs) => [GREETING, ...paragraphs, CLOSING].join('\n\n')

const TEMPLATE_GROUPS = [
  {
    title: 'Bewerbung',
    templates: [
      {
        id: 'question',
        title: 'Frage zur Stelle',
        when: 'Bevor du dich bewirbst und noch etwas Wichtiges offen ist.',
        subject: 'Frage zur Stelle als [Stelle]',
        body: mail(
          'ich interessiere mich für die ausgeschriebene Stelle als [Stelle] und möchte mich gern bei Ihnen bewerben. Vorab habe ich eine Frage:',
          '[Deine Frage]',
          'Über eine kurze Antwort freue ich mich. Telefonisch erreichen Sie mich unter [Telefonnummer].',
        ),
      },
      {
        id: 'documents',
        title: 'Unterlagen nachreichen',
        when: 'Wenn ein Zeugnis oder ein anderes Dokument noch fehlt.',
        subject: 'Unterlagen zu meiner Bewerbung als [Stelle]',
        body: mail(
          'zu meiner Bewerbung als [Stelle] vom [Datum der Bewerbung] reiche ich Ihnen im Anhang folgende Unterlagen nach:',
          '- [Dokument]',
          'Bitte ergänzen Sie damit meine Bewerbung. Falls Sie noch etwas benötigen, melden Sie sich gern bei mir.',
        ),
      },
      {
        id: 'follow-up',
        title: 'Nach der Bewerbung nachfassen',
        when: 'Etwa zwei Wochen nach der Bewerbung, wenn noch keine Antwort da ist.',
        subject: 'Nachfrage zu meiner Bewerbung als [Stelle]',
        body: mail(
          'am [Datum der Bewerbung] habe ich mich bei Ihnen als [Stelle] beworben. Die Aufgabe interessiert mich weiterhin sehr.',
          'Können Sie mir sagen, wie der aktuelle Stand ist und wann ich mit einer Rückmeldung rechnen kann? Falls Sie noch Unterlagen oder Informationen benötigen, sende ich sie Ihnen gern zu.',
          'Vielen Dank für Ihre Mühe.',
        ),
      },
      {
        id: 'withdraw',
        title: 'Bewerbung zurückziehen',
        when: 'Wenn du die Stelle nicht mehr möchtest, bevor es ein Angebot gibt.',
        hint: BENEFITS_HINT,
        subject: 'Rückzug meiner Bewerbung als [Stelle]',
        body: mail(
          'hiermit ziehe ich meine Bewerbung als [Stelle] vom [Datum der Bewerbung] zurück, da ich mich beruflich anders entschieden habe.',
          'Vielen Dank für Ihre Zeit und Ihr Interesse. Für die Besetzung der Stelle wünsche ich Ihnen viel Erfolg.',
        ),
      },
    ],
  },
  {
    title: 'Vorstellungsgespräch',
    templates: [
      {
        id: 'interview-confirm',
        title: 'Termin bestätigen',
        when: 'Sobald du eine Einladung bekommen hast und der Termin passt.',
        subject: 'Bestätigung Vorstellungsgespräch am [Datum]',
        body: mail(
          'vielen Dank für die Einladung zum Vorstellungsgespräch für die Stelle als [Stelle]. Den Termin am [Datum] um [Uhrzeit] Uhr bestätige ich gern.',
          'Ich freue mich darauf, Sie und Ihr Unternehmen näher kennenzulernen.',
        ),
      },
      {
        id: 'interview-reschedule',
        title: 'Termin verschieben',
        when: 'So früh wie möglich, wenn du am vorgeschlagenen Termin nicht kannst.',
        subject: 'Bitte um neuen Termin für das Vorstellungsgespräch am [Datum]',
        body: mail(
          'vielen Dank für die Einladung zum Vorstellungsgespräch für die Stelle als [Stelle]. Leider kann ich den Termin am [Datum] um [Uhrzeit] Uhr nicht wahrnehmen.',
          'An der Stelle bin ich weiterhin sehr interessiert. Passt Ihnen stattdessen einer dieser Termine?',
          '- [Terminvorschlag 1]\n- [Terminvorschlag 2]',
          'Gern richte ich mich auch nach einem anderen Vorschlag von Ihnen. Vielen Dank für Ihr Verständnis.',
        ),
      },
      {
        id: 'interview-cancel',
        title: 'Gespräch absagen',
        when: 'Wenn du nicht zum Gespräch gehen möchtest und die Stelle für dich erledigt ist.',
        hint: BENEFITS_HINT,
        subject: 'Absage Vorstellungsgespräch am [Datum]',
        body: mail(
          'vielen Dank für die Einladung zum Vorstellungsgespräch am [Datum] um [Uhrzeit] Uhr. Ich habe mich beruflich anders entschieden, sage den Termin deshalb ab und ziehe meine Bewerbung als [Stelle] zurück.',
          'Ich danke Ihnen für Ihr Interesse und wünsche Ihnen viel Erfolg bei der Besetzung der Stelle.',
        ),
      },
      {
        id: 'interview-thanks',
        title: 'Für das Gespräch danken',
        when: 'Am besten am selben oder am nächsten Tag.',
        subject: 'Vielen Dank für das Gespräch am [Datum]',
        body: mail(
          'vielen Dank für das freundliche und informative Gespräch am [Datum] über die Stelle als [Stelle].',
          'Besonders angesprochen hat mich [Thema aus dem Gespräch]. Das Gespräch hat mich darin bestärkt, dass die Aufgabe gut zu mir passt, und ich würde sie sehr gern übernehmen.',
          'Falls noch Fragen offen sind, melden Sie sich gern bei mir. Ich freue mich auf Ihre Rückmeldung.',
        ),
      },
      {
        id: 'interview-follow-up',
        title: 'Nach dem Gespräch nachfassen',
        when: 'Wenn die zugesagte Frist für die Rückmeldung verstrichen ist.',
        subject: 'Nachfrage zu unserem Gespräch am [Datum]',
        body: mail(
          'am [Datum] haben wir über die Stelle als [Stelle] gesprochen. Das Gespräch habe ich in guter Erinnerung, und mein Interesse an der Aufgabe ist unverändert groß.',
          'Gibt es schon eine Entscheidung, oder können Sie mir sagen, bis wann ich mit einer Rückmeldung rechnen kann?',
          'Vielen Dank für Ihre Mühe.',
        ),
      },
    ],
  },
  {
    title: 'Angebot',
    templates: [
      {
        id: 'offer-accept',
        title: 'Angebot annehmen',
        when: 'Wenn alle Bedingungen geklärt sind und du zusagen möchtest.',
        subject: 'Zusage für die Stelle als [Stelle]',
        body: mail(
          'vielen Dank für Ihr Angebot. Ich nehme die Stelle als [Stelle] zum [Startdatum] sehr gern an.',
          'Bitte senden Sie mir den Arbeitsvertrag zu und teilen Sie mir mit, welche Unterlagen Sie noch von mir benötigen.',
          'Ich freue mich auf die Zusammenarbeit.',
        ),
      },
      {
        id: 'offer-time',
        title: 'Um Bedenkzeit bitten',
        when: 'Wenn du das Angebot in Ruhe prüfen möchtest.',
        subject: 'Ihr Angebot für die Stelle als [Stelle]',
        body: mail(
          'vielen Dank für Ihr Angebot für die Stelle als [Stelle]. Ich habe mich sehr darüber gefreut.',
          'Ich möchte es sorgfältig prüfen und bitte Sie deshalb um Bedenkzeit bis zum [Datum]. Ist das für Sie in Ordnung?',
          'Vielen Dank für Ihr Verständnis.',
        ),
      },
      {
        id: 'offer-negotiate',
        title: 'Über das Gehalt verhandeln',
        when: 'Wenn dir die Stelle gefällt, das Gehalt aber noch nicht passt.',
        subject: 'Ihr Angebot für die Stelle als [Stelle]',
        body: mail(
          'vielen Dank für Ihr Angebot für die Stelle als [Stelle]. Die Aufgabe und das Team sagen mir sehr zu.',
          'Beim Gehalt möchte ich gern noch einmal mit Ihnen sprechen. Mit Blick auf [Erfahrung oder Qualifikation] halte ich [Betrag] Euro brutto im Jahr für angemessen.',
          'Wann passt es Ihnen für ein kurzes Telefonat? Ich bin zuversichtlich, dass wir eine gute Lösung finden.',
        ),
      },
      {
        id: 'offer-decline',
        title: 'Angebot ablehnen',
        when: 'Sobald deine Entscheidung gegen das Angebot feststeht.',
        hint: BENEFITS_HINT,
        subject: 'Ihr Angebot für die Stelle als [Stelle]',
        body: mail(
          'vielen Dank für Ihr Angebot für die Stelle als [Stelle] und für das Vertrauen, das Sie mir damit entgegenbringen.',
          'Nach reiflicher Überlegung habe ich mich entschieden, das Angebot nicht anzunehmen. Die Entscheidung ist mir nicht leichtgefallen.',
          'Ich danke Ihnen für die angenehmen Gespräche und wünsche Ihnen und Ihrem Team alles Gute.',
        ),
      },
    ],
  },
  {
    title: 'Nach einer Absage',
    templates: [
      {
        id: 'rejection-feedback',
        title: 'Um Feedback bitten',
        when: 'Wenn du wissen möchtest, was du beim nächsten Mal besser machen kannst.',
        subject: 'Ihre Rückmeldung zu meiner Bewerbung als [Stelle]',
        body: mail(
          'vielen Dank für Ihre Rückmeldung zu meiner Bewerbung als [Stelle]. Ich bedaure die Entscheidung, respektiere sie aber selbstverständlich.',
          'Für meine weiteren Bewerbungen würde mir eine kurze Einschätzung sehr helfen: Was hat für Sie den Ausschlag gegeben, und was kann ich verbessern?',
          'Vielen Dank für Ihre Zeit.',
        ),
      },
      {
        id: 'rejection-contact',
        title: 'In Kontakt bleiben',
        when: 'Wenn dich die Firma weiterhin interessiert.',
        subject: 'Ihre Rückmeldung zu meiner Bewerbung als [Stelle]',
        body: mail(
          'vielen Dank für Ihre Rückmeldung und die Zeit, die Sie sich für meine Bewerbung als [Stelle] genommen haben.',
          'Auch wenn es dieses Mal nicht geklappt hat, bleibt [Firma] für mich ein sehr interessanter Arbeitgeber. Wenn künftig eine passende Stelle frei wird, freue ich mich über eine Nachricht von Ihnen.',
          'Ich wünsche Ihnen und Ihrem Team alles Gute.',
        ),
      },
    ],
  },
]

// Setzt den Namen aus den Einstellungen ein; ohne Namen bleibt der Platzhalter.
function fillName(text, name) {
  const trimmed = typeof name === 'string' ? name.trim() : ''
  return trimmed ? text.replaceAll(NAME_PLACEHOLDER, () => trimmed) : text
}

// Zerlegt einen Text in Stücke, damit die Oberfläche Platzhalter hervorheben kann.
function splitPlaceholders(text) {
  return text
    .split(/(\[[^\]\n]+\])/)
    .filter(Boolean)
    .map(part => ({ text: part, placeholder: /^\[[^\]\n]+\]$/.test(part) }))
}

export { TEMPLATE_GROUPS, NAME_PLACEHOLDER, fillName, splitPlaceholders }
