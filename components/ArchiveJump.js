export default function ArchiveJump({ label, targets, onPage }) {
  if (targets.length < 2) return null
  return (
    <select
      className='archive-select'
      aria-label={label}
      value=''
      onChange={async (event) => {
        const { id, page } = targets[event.target.value]
        if (onPage) await onPage(page)
        requestAnimationFrame(() =>
          document.getElementById(id)?.scrollIntoView()
        )
      }}
    >
      <option value='' disabled>
        {label}
      </option>
      {targets.map(({ id, text }, index) => (
        <option value={index} key={id}>
          {text}
        </option>
      ))}
    </select>
  )
}
