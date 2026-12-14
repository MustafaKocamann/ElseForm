import { RadioGroup } from "../ui/RadioGroup";
import { categories, type Filter } from "../../lib/types";

export function CategoryFilter({
  value,
  onChange,
}: {
  value: Filter;
  onChange: (filter: Filter) => void;
}) {
  return (
    <RadioGroup
      label="Kategori"
      name="category"
      value={value}
      options={Object.entries({ all: "Tümü", ...categories }).map(
        ([value, label]) => ({ value, label }),
      )}
      onChange={(event) => onChange(event.target.value as Filter)}
    />
  );
}
