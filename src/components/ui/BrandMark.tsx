import platformIcons from '../../lib/platformIcons'

function BrandMark() {
  return (
    <div className="brand-mark" aria-hidden="true">
      <div className="brand-mark-icon-stack">
        <img className="brand-mark-icon brand-mark-icon-bolt" src={platformIcons.Bolt} alt="" />
        <img className="brand-mark-icon brand-mark-icon-wolt" src={platformIcons.Wolt} alt="" />
        <img className="brand-mark-icon brand-mark-icon-glovo" src={platformIcons.Glovo} alt="" />
      </div>
    </div>
  )
}

export default BrandMark
