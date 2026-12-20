import { useId } from 'react';
import { Search } from 'lucide-react';

export function Field({ label, error, options, unit, value, onChange, ...props }) {
  const id = useId();
  const description = [unit && id + '-unit', error && id + '-error'].filter(Boolean).join(' ');
  const control = {
    id,
    value,
    onChange: (e) => onChange(e.target.value),
    className: 'control',
    'aria-invalid': !!error,
    'aria-describedby': description || undefined,
    ...props,
  };
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium">
        {label}
      </label>
      <div className="relative">
        {options ? (
          <select {...control}>
            <Options items={options} />
          </select>
        ) : (
          <input {...control} />
        )}
        {unit && (
          <span
            id={id + '-unit'}
            className="pointer-events-none absolute top-2.5 right-3 text-muted"
          >
            {unit}
          </span>
        )}
      </div>
      {error && (
        <p id={id + '-error'} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
export function Options({ items }) {
  return Object.entries(items).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}
export function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-3 font-medium">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="toggle"
      />
      {label}
    </label>
  );
}
export function SearchInput({ directory, label }) {
  return (
    <label className="relative min-w-0 flex-1 basis-52">
      <Search aria-hidden="true" className="absolute top-3 left-3 text-muted" size={16} />
      <input
        className="control pl-10"
        aria-label={label}
        placeholder={label}
        type="search"
        maxLength={100}
        value={directory.input}
        onChange={(e) => directory.setInput(e.target.value)}
      />
    </label>
  );
}
export function focusInvalid(form) {
  requestAnimationFrame(() => form.querySelector('[aria-invalid="true"]')?.focus());
}
