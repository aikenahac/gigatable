import { useCallback } from "react";
import {
  useLoaderData,
  useNavigate,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";
import { LandingPage } from "../pages/landing-page";
import { getJsonLdForRoute } from "../site/seo";
import { buildSiteMeta, loadSiteData } from "./site-data";

export function loader({ request }: LoaderFunctionArgs) {
  return loadSiteData(request);
}

export const meta: MetaFunction<typeof loader> = ({ data }) => {
  if (!data) {
    return [];
  }
  return buildSiteMeta(data.seo);
};

export default function SiteRoute() {
  const { route } = useLoaderData<typeof loader>();
  const routerNavigate = useNavigate();
  const navigate = useCallback(
    (href: string) => {
      void routerNavigate(href);
    },
    [routerNavigate],
  );
  const jsonLd = getJsonLdForRoute(route);

  return (
    <>
      <LandingPage navigate={navigate} />
      <script
        type="application/ld+json"
        data-gigatable-seo=""
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
    </>
  );
}
