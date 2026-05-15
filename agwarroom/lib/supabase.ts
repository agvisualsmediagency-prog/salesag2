import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type Sale = {
  id: number
  created_at: string
  date: string
  amount: number
  type: 'retainer' | 'realestate' | 'drone' | 'custom'
  note: string
}

export type Settings = {
  id: number
  monthly_target: number
  annual_goal: number
  retainer_goal: number
  daily_goal: number
}
