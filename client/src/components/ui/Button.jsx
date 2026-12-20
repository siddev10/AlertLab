import { Link } from 'react-router';

export default function Button({ to, primary = false, icon: Icon, children, ...props }) {
  const Element = to ? Link : 'button';
  return (
    <Element
      {...(to ? { to } : { type: 'button' })}
      className={primary ? 'button primary' : children ? 'button' : 'button icon-only'}
      {...props}
    >
      <Icon size={16} aria-hidden="true" />
      {children}
    </Element>
  );
}
