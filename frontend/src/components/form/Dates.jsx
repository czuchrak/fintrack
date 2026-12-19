import { Zoom } from "@mui/material";
import { getFnsLocale, getFullDate } from "../../utils/helpers";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { MobileDatePicker } from "@mui/x-date-pickers/MobileDatePicker";
import { MobileDateTimePicker } from "@mui/x-date-pickers/MobileDateTimePicker";

const globalMinDate = new Date("2020-01-01");
const globalMaxDate = new Date();
globalMaxDate.setDate(1);
globalMaxDate.setMonth(globalMaxDate.getMonth() + 1);

function toDate(value) {
  if (value === null || value === undefined || value === "") return null;
  return value instanceof Date ? value : new Date(value);
}

function textFieldProps(name, formik) {
  return {
    id: name,
    name: name,
    variant: "standard",
    onBlur: formik.handleBlur,
    error: formik.touched[name] && Boolean(formik.errors[name]),
    helperText:
      formik.touched[name] &&
      Boolean(formik.errors[name]) &&
      formik.errors[name],
  };
}

export function DateInput({
  name,
  label,
  formik,
  inputFormat,
  views,
  disabled,
  minDate,
  maxDate,
}) {
  return (
    <LocalizationProvider
      dateAdapter={AdapterDateFns}
      adapterLocale={getFnsLocale()}
    >
      <MobileDatePicker
        format={inputFormat}
        views={views}
        label={label}
        disabled={disabled}
        minDate={minDate ?? globalMinDate}
        maxDate={maxDate ?? globalMaxDate}
        value={toDate(formik.values[name])}
        onChange={(newValue) => {
          if (views && newValue) newValue.setDate(1);
          formik.setFieldValue(name, newValue);
        }}
        slots={{ mobileTransition: Zoom }}
        slotProps={{ textField: textFieldProps(name, formik) }}
      />
    </LocalizationProvider>
  );
}

export function DateTimeInput({ name, label, formik }) {
  return (
    <LocalizationProvider
      dateAdapter={AdapterDateFns}
      adapterLocale={getFnsLocale()}
    >
      <MobileDateTimePicker
        label={label}
        value={toDate(formik.values[name])}
        onChange={(newValue) => {
          formik.setFieldValue(name, newValue ? getFullDate(newValue) : null);
        }}
        slots={{ mobileTransition: Zoom }}
        slotProps={{ textField: textFieldProps(name, formik) }}
      />
    </LocalizationProvider>
  );
}
