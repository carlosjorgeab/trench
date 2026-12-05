'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function Home() {
  const router = useRouter()

  useEffect(() => {
    router.replace('/auth/login')
  }, [router])

  return (
    <div
      onClick={() => router.replace('/auth/login')}
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(145deg, #1565C0 0%, #0D47A1 100%)',
        position: 'relative',
        overflow: 'hidden',
        cursor: 'pointer',
      }}
    >
      <div style={{ textAlign: 'center', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
        <div style={{ width: '100px', height: '100px', borderRadius: '24px', overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,0.35)', backgroundColor: '#1565C0' }}>
          <img src="/logo.svg" alt="TRENCH Logo" width={100} height={100} style={{ display: 'block' }} />
        </div>
        <h1 style={{ margin: 0, fontSize: '2.5rem', fontWeight: 900, color: '#ffffff', fontFamily: 'Inter, sans-serif' }}>TRENCH</h1>
        <button
          onClick={(e) => {
            e.stopPropagation()
            router.replace('/auth/login')
          }}
          style={{
            backgroundColor: '#FFD54F',
            color: '#0D47A1',
            border: 'none',
            borderRadius: '12px',
            padding: '12px 28px',
            fontSize: '0.95rem',
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
          }}
        >
          Acessar Sistema / Login
        </button>
      </div>
    </div>
  )
}
