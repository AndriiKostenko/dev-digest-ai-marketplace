import { Link } from "react-router";

export const meta = () => [{ title: "Page not found – dev-digest marketplace" }];

export default function NotFound() {
  return (
    <>
      <h1>Page not found</h1>
      <p className="lead">The address may be wrong, or the plugin was renamed or removed.</p>
      <Link to="/">See all plugins</Link>
    </>
  );
}
