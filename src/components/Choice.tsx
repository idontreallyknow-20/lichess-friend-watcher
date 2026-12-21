interface ChoiceProps {
  label: string;
  value: string;
  onChange: (id: string) => void;
  options: { id: string; label: string }[];
}

/** A row of words where one is picked. */
export function Choice({ label, value, onChange, options }: ChoiceProps) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" className="choice__option" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
