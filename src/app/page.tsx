import DashboardExplorer from "@/components/dashboard/DashboardExplorer";

export default function HomePage() {
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Dimension View</p>
          <h1 className="page-title">Explore customer experience dimensions</h1>
          <p className="page-subtitle">Filter review Yogyakarta F&B berdasarkan destination, rating, sentiment, dan aspek. Semua metrik di bawah dihitung interaktif dari derived dataset yang berasal dari file raw Kaggle.</p>
        </div>
      </div>
      <DashboardExplorer />
    </>
  );
}
