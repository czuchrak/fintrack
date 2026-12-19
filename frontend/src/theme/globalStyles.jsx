import { GlobalStyles as MuiGlobalStyles } from "@mui/material";

// ----------------------------------------------------------------------

export default function GlobalStyles() {
  return (
    <MuiGlobalStyles
      styles={(theme) => ({
        "*": {
          margin: 0,
          padding: 0,
          boxSizing: "border-box",
        },
        html: {
          width: "100%",
          height: "100%",
          WebkitTextSizeAdjust: "100%",
          WebkitOverflowScrolling: "touch",
        },
        body: {
          width: "100%",
          height: "100%",
        },
        "#root": {
          width: "100%",
          height: "100%",
        },
        input: {
          "&[type=number]": {
            MozAppearance: "textfield",
            "&::-webkit-outer-spin-button": { margin: 0, WebkitAppearance: "none" },
            "&::-webkit-inner-spin-button": { margin: 0, WebkitAppearance: "none" },
          },
        },
        textarea: {
          "&::-webkit-input-placeholder": { color: theme.palette.text.disabled },
          "&::-moz-placeholder": { opacity: 1, color: theme.palette.text.disabled },
          "&:-ms-input-placeholder": { color: theme.palette.text.disabled },
          "&::placeholder": { color: theme.palette.text.disabled },
        },
        a: { color: theme.palette.primary.main },
        img: { display: "block", maxWidth: "100%" },
      })}
    />
  );
}
