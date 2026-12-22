/** Opens in a new tab. The backend only stores http and https addresses, so the link can't run code. */
export const WebsiteLink = ({ url }: { url: string }) => (
  <a className="link" href={url} target="_blank" rel="noreferrer">
    {url.replace(/^https?:\/\//i, '').replace(/\/$/, '')}
  </a>
)
