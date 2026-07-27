import { useState } from 'react'
import { UploadSimple, Warning } from '@phosphor-icons/react'
import Modal from './ui/Modal'
import Button from './ui/Button'
import PlatformIcon from './ui/PlatformIcon'
import { getPlatformStatusMeta } from '../lib/statusMeta'
import {
  commitImport,
  flagDuplicateAccountIds,
  mapSheetRows,
  PLATFORMS_FOR_IMPORT,
  type ImportedCourier,
  type ImportResult,
} from '../lib/importRoster'

type ImportRosterModalProps = {
  managerId: string
  managerName: string
  onClose: () => void
  onImported: () => void
}

type Stage = 'pick' | 'preview' | 'importing' | 'done'

function ImportRosterModal({ managerId, managerName, onClose, onImported }: ImportRosterModalProps) {
  const [stage, setStage] = useState<Stage>('pick')
  const [sheetName, setSheetName] = useState('')
  const [rows, setRows] = useState<ImportedCourier[]>([])
  const [error, setError] = useState<string | undefined>(undefined)
  const [result, setResult] = useState<ImportResult | null>(null)

  const importableCount = rows.filter((row) => !row.skip).length

  const handleFile = async (file: File) => {
    setError(undefined)
    try {
      const { default: readXlsxFile } = await import('read-excel-file/browser')
      const sheets = await readXlsxFile(file)
      if (sheets.length === 0) throw new Error('The workbook has no sheets.')

      const chosen = sheets.find((sheet) => sheet.sheet.trim().toLowerCase() === 'polished') ?? sheets[0]
      const [headerRow, ...dataRows] = chosen.data ?? []
      if (!headerRow) throw new Error(`Sheet "${chosen.sheet}" is empty.`)
      if (!headerRow) throw new Error(`Sheet "${chosen.sheet}" is empty.`)

      const parsed = flagDuplicateAccountIds(mapSheetRows(headerRow, dataRows))
      setSheetName(chosen.sheet)
      setRows(parsed)
      setStage('preview')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that file — is it a valid .xlsx?')
    }
  }

  const handleConfirm = async () => {
    setStage('importing')
    setError(undefined)
    try {
      const importResult = await commitImport(managerId, rows)
      setResult(importResult)
      setStage('done')
      onImported()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed — please try again.')
      setStage('preview')
    }
  }

  return (
    <Modal
      title="Import roster"
      description={`Import couriers from an .xlsx file into ${managerName}.`}
      wide={stage === 'preview' || stage === 'importing'}
      onClose={onClose}
    >
      {stage === 'pick' && (
        <div className="import-roster-pick">
          <label className="import-roster-dropzone">
            <UploadSimple size={28} weight="bold" aria-hidden="true" />
            <span>Choose an .xlsx file</span>
            <span className="field-helper">
              Looks for a sheet named "polished" (case-insensitive), falling back to the first sheet.
            </span>
            <input
              type="file"
              accept=".xlsx"
              className="visually-hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) handleFile(file)
              }}
            />
          </label>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {(stage === 'preview' || stage === 'importing') && (
        <div className="import-roster-preview">
          <p className="field-helper">
            Sheet "{sheetName}" — {rows.length} row{rows.length === 1 ? '' : 's'}, {importableCount} will be imported
            {rows.length - importableCount > 0 ? `, ${rows.length - importableCount} skipped (no name)` : ''}.
          </p>

          <div className="import-roster-table-wrap">
            <table className="import-roster-table">
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>City</th>
                  <th>Platforms</th>
                  <th>Warnings</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.rowNumber} className={row.skip ? 'import-roster-row-skip' : undefined}>
                    <td>{row.rowNumber}</td>
                    <td>{row.name ?? '—'}</td>
                    <td>{row.phone ?? '—'}</td>
                    <td>{row.city ?? '—'}</td>
                    <td>
                      <div className="import-roster-platforms">
                        {PLATFORMS_FOR_IMPORT.map((platform) => {
                          const entry = row.platforms[platform]
                          if (!entry) return null
                          if (entry.status === 'Not Applied' && !entry.transferRequired) return null
                          const meta = getPlatformStatusMeta(entry.status)
                          const label = entry.transferRequired ? 'Transfer required' : (entry.accountId ?? meta.label)
                          const tone = entry.transferRequired ? 'info' : meta.tone
                          return (
                            <span key={platform} className={`status-select status-select-${tone} import-roster-platform-pill`}>
                              <PlatformIcon platform={platform} size={13} />
                              {label}
                            </span>
                          )
                        })}
                      </div>
                    </td>
                    <td>
                      {row.warnings.length > 0 && (
                        <span className="import-roster-warning" title={row.warnings.join('\n')}>
                          <Warning size={14} weight="bold" aria-hidden="true" /> {row.warnings.length}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}

          <div className="modal-actions">
            <Button type="button" variant="ghost" onClick={onClose} disabled={stage === 'importing'}>
              Cancel
            </Button>
            <Button type="button" variant="primary" disabled={stage === 'importing' || importableCount === 0} onClick={handleConfirm}>
              {stage === 'importing' ? 'Importing…' : `Import ${importableCount} courier${importableCount === 1 ? '' : 's'}`}
            </Button>
          </div>
        </div>
      )}

      {stage === 'done' && result && (
        <div className="import-roster-done">
          <p>
            Created <strong>{result.created}</strong>, updated <strong>{result.updated}</strong>
            {result.skipped > 0 ? `, skipped ${result.skipped}` : ''}.
          </p>
          <div className="modal-actions">
            <Button type="button" variant="primary" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

export default ImportRosterModal
