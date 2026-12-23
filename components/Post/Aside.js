import TableOfContents from './TableOfContents'
export default function Aside(props) {
  return (
    <aside className='reading-aside'>
      <TableOfContents {...props} />
    </aside>
  )
}
