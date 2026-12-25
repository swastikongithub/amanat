// A piece of the night, for the one thing beside the page. At most one on a page. Everything in it looks as it does on a sky,
// only inputs stay white. label: its name for screen readers. A heading that can be seen goes inside.
export const Night = ({ label, className = '', ...rest }) => <aside aria-label={label} className={`on-sky night ${className}`} {...rest} />
