import { ScooterLoader } from "@/components/ui/scooter-loader";

export function EditorSkeleton() {
  return (
    <ScooterLoader
      fullScreen
      label="Đang chuẩn bị bàn viết review…"
      sublabel="Sẵn sàng lên bài và khoe bộ ảnh đẹp của bạn"
    />
  );
}
