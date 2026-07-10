import { useState } from 'react'
import { ArrowRight } from '@phosphor-icons/react'
import type { BonusStatus, Referral } from '../types'
import BonusStatusSelect from './ui/BonusStatusSelect'

type ReferralsListProps = {
  referrals: Referral[]
  readOnly?: boolean
  onUpdateBonus: (referralId: string, bonusAmount: number | null, bonusStatus: BonusStatus) => void
}

function BonusAmountInput({ referral, onCommit }: { referral: Referral; onCommit: (amount: number | null) => void }) {
  const [value, setValue] = useState(referral.bonusAmount === null ? '' : String(referral.bonusAmount))

  return (
    <input
      type="number"
      inputMode="decimal"
      min="0"
      step="0.01"
      placeholder="Amount"
      className="text-input bonus-amount-input"
      value={value}
      aria-label={`Bonus amount for ${referral.referredName}`}
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => onCommit(value.trim() === '' ? null : Number(value))}
    />
  )
}

function ReferralsList({ referrals, readOnly = false, onUpdateBonus }: ReferralsListProps) {
  if (referrals.length === 0) {
    return (
      <div className="empty-state">
        <p>No referrals yet.</p>
        <p className="muted">Set "Referred by" when adding a new courier to track referrals here.</p>
      </div>
    )
  }

  return (
    <div className="stack-card">
      <div className="table-head">
        <h3>Referrals</h3>
        <span>{referrals.length} total</span>
      </div>

      <div className="stack-list">
        {referrals.map((referral) => (
          <article key={referral.id} className="request-item">
            <div className="request-item-main">
              <p className="request-title referral-chain">
                {referral.referrerName}
                <ArrowRight size={14} weight="bold" aria-hidden="true" />
                {referral.referredName}
              </p>
              <p className="request-meta">Referred on {referral.createdAt}</p>
            </div>
            <div className="request-item-actions">
              {!readOnly && (
                <BonusAmountInput
                  referral={referral}
                  onCommit={(amount) => onUpdateBonus(referral.id, amount, referral.bonusStatus)}
                />
              )}
              {readOnly && referral.bonusAmount !== null && (
                <span className="muted">{referral.bonusAmount.toFixed(2)}</span>
              )}
              <BonusStatusSelect
                label={`Bonus status for ${referral.referredName}`}
                status={referral.bonusStatus}
                readOnly={readOnly}
                onChange={(status) => onUpdateBonus(referral.id, referral.bonusAmount, status)}
              />
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}

export default ReferralsList
