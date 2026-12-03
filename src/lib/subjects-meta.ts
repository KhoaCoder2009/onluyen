export type SubjectGroupKey = "ALL" | "STEM" | "SOCIAL" | "OPEN_ONLY";

export interface SubjectPalette {
  bg: string;
  softBg: string;
  hoverBg: string;
  border: string;
  ink: string;
  accent: string;
}

export interface SubjectMeta {
  group: "STEM" | "SOCIAL";
  groupLabel: string;
  shortLabel: string;
  palette: SubjectPalette;
}

const DEFAULT_PALETTE: SubjectPalette = {
  bg: "#E9E2FF",
  softBg: "#F5F2FF",
  hoverBg: "#EFE9FF",
  border: "#DDD4FB",
  ink: "#5346A8",
  accent: "#8175D8",
};

const SUBJECT_META_MAP: Record<string, SubjectMeta> = {
  "toan-hoc": {
    group: "STEM",
    groupLabel: "Khoa học Tự nhiên",
    shortLabel: "Toán",
    palette: {
      bg: "#E9E2FF",
      softBg: "#F5F2FF",
      hoverBg: "#EFE9FF",
      border: "#DDD4FB",
      ink: "#5346A8",
      accent: "#8175D8",
    },
  },
  "vat-li": {
    group: "STEM",
    groupLabel: "Khoa học Tự nhiên",
    shortLabel: "Vật lí",
    palette: {
      bg: "#DDEEFF",
      softBg: "#F0F7FF",
      hoverBg: "#E6F2FF",
      border: "#C5E0FA",
      ink: "#1F5B94",
      accent: "#5D9EE5",
    },
  },
  "hoa-hoc": {
    group: "STEM",
    groupLabel: "Khoa học Tự nhiên",
    shortLabel: "Hóa học",
    palette: {
      bg: "#DDF5E9",
      softBg: "#EFFBF5",
      hoverBg: "#E4F8EE",
      border: "#BEEBD4",
      ink: "#1F6E4C",
      accent: "#56B98C",
    },
  },
  "lich-su": {
    group: "SOCIAL",
    groupLabel: "Khoa học Xã hội",
    shortLabel: "Lịch sử",
    palette: {
      bg: "#FFF1C9",
      softBg: "#FFF9E8",
      hoverBg: "#FFF5D7",
      border: "#F6E0A2",
      ink: "#83580D",
      accent: "#E7AE52",
    },
  },
  "sinh-hoc": {
    group: "STEM",
    groupLabel: "Khoa học Tự nhiên",
    shortLabel: "Sinh học",
    palette: {
      bg: "#FFE1EC",
      softBg: "#FFF1F6",
      hoverBg: "#FFE9F1",
      border: "#F8C6D8",
      ink: "#9E2F5A",
      accent: "#E97880",
    },
  },
  "tin-hoc": {
    group: "SOCIAL",
    groupLabel: "Công nghệ & Tin học",
    shortLabel: "Tin học",
    palette: {
      bg: "#E5E8FF",
      softBg: "#F2F4FF",
      hoverBg: "#ECEEFF",
      border: "#CED4FC",
      ink: "#3E47A6",
      accent: "#717CE0",
    },
  },
  "tieng-anh": {
    group: "SOCIAL",
    groupLabel: "Ngoại ngữ",
    shortLabel: "Tiếng Anh",
    palette: {
      bg: "#FFE5D9",
      softBg: "#FFF3ED",
      hoverBg: "#FFECE3",
      border: "#FBD1BE",
      ink: "#9A4624",
      accent: "#E78A61",
    },
  },
};

export function getSubjectMeta(slug: string, fallbackName?: string): SubjectMeta {
  return (
    SUBJECT_META_MAP[slug] ?? {
      group: "STEM",
      groupLabel: "Môn thi",
      shortLabel: fallbackName || "Môn thi",
      palette: DEFAULT_PALETTE,
    }
  );
}

export const SUBJECT_GROUPS: { key: SubjectGroupKey; label: string }[] = [
  { key: "ALL", label: "Tất cả" },
  { key: "STEM", label: "Khoa học Tự nhiên" },
  { key: "SOCIAL", label: "Xã hội, Tin & Anh" },
  { key: "OPEN_ONLY", label: "Đang có đề mở" },
];
