import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET() {
  const { data, error } = await supabase
    .from('settings')
    .select('*')
    .eq('id', 1)
    .single()

  if (error) {
    // Return defaults if no settings row yet
    return NextResponse.json({ id: 1, monthly_target: 15000, annual_goal: 100000, retainer_goal: 10000, daily_goal: 1000 })
  }
  return NextResponse.json(data)
}

export async function PUT(req: Request) {
  const body = await req.json()
  const { monthly_target, annual_goal, retainer_goal, daily_goal } = body

  const { data, error } = await supabase
    .from('settings')
    .upsert({ id: 1, monthly_target, annual_goal, retainer_goal, daily_goal })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
