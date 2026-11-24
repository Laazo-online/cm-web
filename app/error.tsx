"use client";
export default function ErrorPage() {
  return <main role="alert"><p>Something went wrong. Please try again.</p><button onClick={() => { const url = new URL(window.location.href); url.searchParams.delete("__cm_retry"); window.location.assign(url.href); }}>Try again</button></main>;
}
