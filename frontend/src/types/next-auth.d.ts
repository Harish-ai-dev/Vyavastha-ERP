import NextAuth from "next-auth"

declare module "next-auth" {
  interface User {
    id: string
    emp_id: string | null
    full_name: string
    role: string | null
    tokenVersion: number
  }

  interface Session {
    user: {
      id: string
      emp_id: string
      role: string
      name?: string | null
    }
  }
}
