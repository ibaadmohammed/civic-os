import { getServerSession } from "next-auth";
import { authOptions } from "./options";

export function requireServerSession() {
  return getServerSession(authOptions);
}
