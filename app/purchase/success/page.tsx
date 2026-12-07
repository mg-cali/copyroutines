import { redirect } from "next/navigation";

/** Legacy purchase URLs now lead to the free catalog. */
export default function Page() { redirect("/routines"); }
