// docqet:implements capability:view-a-product
import { useState, type ReactNode } from "react";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import RadioButtonCheckedRoundedIcon from "@mui/icons-material/RadioButtonCheckedRounded";
import RadioButtonUncheckedRoundedIcon from "@mui/icons-material/RadioButtonUncheckedRounded";
import UnfoldMoreRoundedIcon from "@mui/icons-material/UnfoldMoreRounded";
import Menu from "@mui/material/Menu";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import Tooltip from "@mui/material/Tooltip";
import type { Product, Project } from "../../state";

/* A product's mark, wherever one is named. */
export function ProductIcon({ size = 16 }: { size?: number }) {
  return <Inventory2OutlinedIcon sx={{ fontSize: size, flex: "none", color: "text.secondary" }} />;
}

/* A project's mark, wherever one is named. */
export function ProjectIcon({ size = 14 }: { size?: number }) {
  return <FolderOutlinedIcon sx={{ fontSize: size, flex: "none", color: "text.secondary" }} />;
}

/* What a picker in the header is: its name, as a button opening its menu, over a quieter line saying more, both cut short if the bar is narrow. */
export const filterSx: SystemStyleObject<Theme> = {
  display: "grid",
  minWidth: 0,
  "& strong": { fontWeight: 600, fontSize: 15, letterSpacing: "-0.01em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
};

/* The quieter line under a picker's name, or an option's. */
export const hintSx: SystemStyleObject<Theme> = { fontSize: 12, color: "text.disabled", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

/* A picker's name, as the button that opens its menu. */
export const switchSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.5,
  justifySelf: "start",
  maxWidth: "calc(100% + 12px)",
  mx: "-6px",
  my: "-2px",
  px: 0.75,
  py: "2px",
  border: 0,
  borderRadius: "5px",
  bgcolor: "transparent",
  color: "inherit",
  font: "inherit",
  cursor: "pointer",
  "&:hover, &[aria-expanded=true]": { bgcolor: "surface.accentSoft" },
  "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 1 },
  "& svg": { color: "text.disabled" },
};

/* Where a picker's menu hangs: just under it, at least as wide. */
export const menuSlots = (anchor: HTMLElement | null) => ({ paper: { sx: { mt: 0.75, minWidth: anchor?.offsetWidth } } });

/* A heading over a group of a menu's options. */
function MenuGroup({ children }: { children: ReactNode }) {
  return (
    <Box component="li" role="presentation" sx={{ px: 1.25, pt: 1.25, pb: 0.5, typography: "overline", color: "text.disabled" }}>
      {children}
    </Box>
  );
}

/* An option in a picker's menu: its mark and name, over a line saying more, lined up under the name. */
export function Option({ icon, name, hint }: { icon?: ReactNode; name: ReactNode; hint: ReactNode }) {
  return (
    <Box
      component="span"
      sx={{
        display: "grid",
        gridTemplateColumns: icon ? "auto minmax(0, 1fr)" : "minmax(0, 1fr)",
        columnGap: 0.75,
        alignItems: "center",
        flex: 1,
        minWidth: 0,
        mr: 1.5,
      }}
    >
      {icon ? (
        <Box component="span" aria-hidden sx={{ display: "inline-flex" }}>
          {icon}
        </Box>
      ) : null}
      <Box component="span" sx={{ fontSize: 13.5, fontWeight: 550, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        {name}
      </Box>
      <Box component="span" sx={[hintSx, icon ? { gridColumn: 2 } : {}]}>
        {hint}
      </Box>
    </Box>
  );
}

/* A product to choose in the header. */
export type ProductChoice = Product;

/* When a project last changed, as the server was sent it, and at which commit, shortened as git does. The whole commit is in its tooltip, with why it can be older than the repository's last. */
export function LastChanged({ project }: { project: Project }) {
  return (
    <>
      Last changed {new Date(project.committedAt).toLocaleDateString(undefined, { dateStyle: "medium" })} ·{" "}
      <Tooltip title={`Up to date as of commit ${project.commit}. A project is sent again only when something in it changes.`}>
        <code>{project.commit.slice(0, 7)}</code>
      </Tooltip>
    </>
  );
}

export const projectCount = (n: number) => `${n} project${n === 1 ? "" : "s"}`;

/*
 * Which product the page shows, in the header: its mark and its name, and
 * nothing of its projects. Which of them show, and when each last
 * changed, is the scope's. With one product there's nothing to choose,
 * so it's just the name.
 */
export default function ProductPicker({ product, products, onProduct }: { product: Product; products: ProductChoice[]; onProduct: (id: string) => void }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const name = <strong>{product.name}</strong>;

  if (products.length < 2) {
    return (
      <Box sx={[filterSx, { display: "flex", alignItems: "center", gap: 0.75 }]}>
        <ProductIcon size={18} />
        {name}
      </Box>
    );
  }

  return (
    <Box sx={filterSx}>
      <Box
        component="button"
        type="button"
        sx={[switchSx, { gap: 0.75 }]}
        aria-haspopup="menu"
        aria-expanded={anchor ? true : undefined}
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        <ProductIcon size={18} />
        {name}
        <UnfoldMoreRoundedIcon aria-hidden sx={{ fontSize: 16 }} />
      </Box>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={menuSlots(anchor)}
      >
        <MenuGroup>Products</MenuGroup>
        {products.map((p) => {
          const on = p.id === product.id;
          return (
            <MenuItem
              key={p.id}
              role="menuitemradio"
              aria-checked={on}
              selected={on}
              onClick={() => {
                setAnchor(null);
                if (!on) onProduct(p.id);
              }}
            >
              <Radio on={on} />
              <Option icon={<ProductIcon />} name={p.name} hint={projectCount(p.projects.length)} />
            </MenuItem>
          );
        })}
      </Menu>
    </Box>
  );
}

/* Whether a single choice in a menu is the one chosen. */
export function Radio({ on }: { on: boolean }) {
  return on ? (
    <RadioButtonCheckedRoundedIcon aria-hidden sx={{ fontSize: 18, flex: "none", color: "primary.main" }} />
  ) : (
    <RadioButtonUncheckedRoundedIcon aria-hidden sx={{ fontSize: 18, flex: "none", color: "text.disabled" }} />
  );
}
