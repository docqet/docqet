import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import { getVersion } from "../../services/docqet/version";

/*
 * Which docqet is serving, quietly at the foot of the side nav, such as
 * "Docqet v1.2.0", or "Docqet dev" when run from source. Nothing shows until
 * the server says, or if it can't.
 */
export default function Version() {
  const [version, setVersion] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    getVersion().then(
      (v) => live && setVersion(v.version),
      () => {},
    );
    return () => {
      live = false;
    };
  }, []);
  if (!version) return null;
  return (
    <Box sx={{ mt: "auto", px: 2.5, py: 1.5, fontSize: 11.5, color: "text.disabled", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
      Docqet {version}
    </Box>
  );
}
