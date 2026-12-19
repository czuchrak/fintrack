import { Children, useState } from "react";
import { Box, Fade, IconButton, Stack } from "@mui/material";
import NavigateBeforeIcon from "@mui/icons-material/NavigateBefore";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import FiberManualRecordIcon from "@mui/icons-material/FiberManualRecord";

const navButtonSx = {
  position: "absolute",
  top: "50%",
  transform: "translateY(-50%)",
  zIndex: 1,
  opacity: 0,
  transition: "opacity 200ms",
  color: "common.white",
  backgroundColor: "grey.600",
  "&:hover": { backgroundColor: "grey.800", opacity: 1 },
};

export default function Carousel({ children, height }) {
  const items = Children.toArray(children);
  const [selected, setSelected] = useState(0);
  const count = items.length;
  const index = count === 0 ? 0 : selected % count;

  const go = (next) => setSelected((next + count) % count);

  return (
    <Box sx={{ position: "relative", "&:hover .carousel-nav": { opacity: 0.6 } }}>
      <Box sx={{ position: "relative", height, overflow: "hidden" }}>
        {items.map((child, i) => (
          <Fade key={child.key ?? i} in={i === index} timeout={500}>
            <Box sx={{ position: "absolute", inset: 0 }} aria-hidden={i !== index}>
              {child}
            </Box>
          </Fade>
        ))}
        {count > 1 && (
          <>
            <IconButton
              className="carousel-nav"
              aria-label="Poprzedni"
              size="small"
              onClick={() => go(index - 1)}
              sx={{ ...navButtonSx, left: 0 }}
            >
              <NavigateBeforeIcon />
            </IconButton>
            <IconButton
              className="carousel-nav"
              aria-label="Następny"
              size="small"
              onClick={() => go(index + 1)}
              sx={{ ...navButtonSx, right: 0 }}
            >
              <NavigateNextIcon />
            </IconButton>
          </>
        )}
      </Box>
      {count > 1 && (
        <Stack direction="row" sx={{ justifyContent: "center", mt: 1.25 }}>
          {items.map((child, i) => (
            <IconButton
              key={child.key ?? i}
              size="small"
              aria-label={`Slajd ${i + 1}`}
              aria-current={i === index}
              onClick={() => go(i)}
              sx={{ p: 0.125, color: i === index ? "#494949" : "#afafaf" }}
            >
              <FiberManualRecordIcon sx={{ fontSize: 15 }} />
            </IconButton>
          ))}
        </Stack>
      )}
    </Box>
  );
}
