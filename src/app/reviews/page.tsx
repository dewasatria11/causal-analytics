import ReviewsTable from "@/components/reviews/ReviewsTable";

export default function ReviewsPage() {
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Table View</p>
          <h1 className="page-title">Review explorer</h1>
          <p className="page-subtitle">Telusuri review asli dan hasil ekstraksi aspect sentiment. Username tidak dipublikasikan di UI; reviewer direpresentasikan dengan ID hash pada derived data.</p>
        </div>
      </div>
      <ReviewsTable />
    </>
  );
}
