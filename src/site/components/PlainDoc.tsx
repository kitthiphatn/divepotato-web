// Renders the plain-text policy format: blank line = paragraph, "## " = heading, "- " = bullet
export function PlainDoc({ text }: { text: string }) {
  const blocks = text.replace(/\r\n/g, '\n').split(/\n{2,}/)
  return (
    <div className="prose">
      {blocks.map((b, i) => {
        const lines = b.split('\n').filter((l) => l.trim())
        if (!lines.length) return null
        if (lines[0].startsWith('## ')) {
          const rest = lines.slice(1)
          return (
            <div key={i}>
              <h2>{lines[0].slice(3)}</h2>
              {rest.length > 0 && <Lines lines={rest} />}
            </div>
          )
        }
        return <Lines key={i} lines={lines} />
      })}
    </div>
  )
}

function Lines({ lines }: { lines: string[] }) {
  if (lines.every((l) => l.startsWith('- ')))
    return (
      <ul>
        {lines.map((l, i) => (
          <li key={i}>{l.slice(2)}</li>
        ))}
      </ul>
    )
  return <p style={{ whiteSpace: 'pre-line' }}>{lines.join('\n')}</p>
}
