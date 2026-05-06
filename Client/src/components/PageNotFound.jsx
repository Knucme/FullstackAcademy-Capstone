import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

function PageNotFound() {
  const navigate = useNavigate();

  useEffect(() => {
    const t = setTimeout(() => navigate("/", { replace: true }), 3000);
    return () => clearTimeout(t);
  }, [navigate]);

  return (
    <div className="page">
      <h4>Page not found</h4>
      <p>You&apos;ll be redirected home in a moment.</p>
    </div>
  );
}

export default PageNotFound;
