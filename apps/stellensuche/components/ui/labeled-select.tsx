import {
  useId,
  type ComponentProps,
} from "react";
import { Label } from "./label";
import { Select } from "./select";


type LabeledSelectProps = Omit<ComponentProps<typeof Select>, "id"> & {
  label: string;
  wrapperClassName?: string;
};

export function LabeledSelect({
  label,
  wrapperClassName,
  ...props
}: LabeledSelectProps) {
  const id = useId();

  return (
    <div className={wrapperClassName}>
      <Label
        htmlFor={id}
        className="mb-2 block"
      >
        {label}
      </Label>
      <Select
        id={id}
        {...props}
      />
    </div>
  );
}
