interface Props<Value extends string> {
  label: string;
  options: { value: Value; text: string }[];
  selected: Value;
  onSelect: (value: Value) => void;
}

/** A row of buttons, with one selected. */
export function Filters<Value extends string>({ label, options, selected, onSelect }: Props<Value>) {
  return (
    <div className="filters" role="group" aria-label={label}>
      {options.map(({ value, text }) => (
        <button key={value} type="button" aria-pressed={value === selected} onClick={() => onSelect(value)}>
          {text}
        </button>
      ))}
    </div>
  );
}
