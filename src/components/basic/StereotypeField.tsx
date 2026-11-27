import { useMemo } from 'react';
import type { StereotypeInfo } from '../../api/Uml';
import Combobox, { type ComboOption } from './Combobox';

type Props = {
  title?: string;
  value?: string;
  onChange: (value: string) => void;
  /** Standard stereotypes for this kind of element. */
  catalogue: StereotypeInfo[];
  /** Stereotypes already used on other elements of the diagram; listed first. */
  used?: string[];
  placeholder?: string;
};

/** Strip guillemets/angle quotes people type out of habit: «entity» or <<entity>> → entity. */
const clean = (text: string) => text.replace(/«|»|<<|>>/g, '');

/** Stereotype input: shown as «value», with the diagram's own and the standard stereotypes as suggestions. */
export default function StereotypeField({ title = 'Stereotype', value, onChange, catalogue, used = [], placeholder }: Props) {
  const options = useMemo<ComboOption[]>(() => {
    const standard = new Set(catalogue.map(s => s.name));
    const own = [...new Set(used.map(u => u.trim()).filter(u => u && !standard.has(u)))].sort((a, b) => a.localeCompare(b));
    return [
      ...own.map(u => ({ value: u, group: 'In this diagram' })),
      ...catalogue.map(s => ({ value: s.name, description: s.description, group: 'UML standard' })),
    ];
  }, [catalogue, used]);
  return (
    <Combobox title={title} value={value} onChange={onChange} options={options} clean={clean}
      prefix="«" suffix="»" placeholder={placeholder ?? 'none'} />
  );
}
