import { useSearchParams } from "react-router-dom"
import { yt_html } from "../assets/assets"

// Values from the URL are untrusted: escape them before putting them into HTML
const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

// Only allow real image links (http/https), never javascript: or data: URLs
const safeImageUrl = (value: string | null) => {
  try {
    const url = new URL(value || '')
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : ''
  } catch {
    return ''
  }
}

const YtPreview = () => {

  const [searchParams] = useSearchParams()

  const thumbnail_url = safeImageUrl(searchParams.get('thumbnail_url'))
  const title = searchParams.get('title') || ''

  const new_html = yt_html
    .replace("%%THUMBNAIL_URL%%", escapeHtml(thumbnail_url))
    .replace("%%TITLE%%", escapeHtml(title));

  return (
    <div className='fixed inset-0 z-100 bg-black'>
       {/* sandbox: the preview's scripts run isolated from this site and its login */}
       <iframe srcDoc={new_html} sandbox="allow-scripts" width="100%" height="100%"></iframe>
    </div>
  )
}

export default YtPreview
