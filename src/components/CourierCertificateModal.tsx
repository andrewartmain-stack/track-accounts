import { useRef, useState } from 'react'
import { Download, FilePdf } from '@phosphor-icons/react'
import Modal from './ui/Modal'
import Button from './ui/Button'
import PlatformIcon from './ui/PlatformIcon'
import type { Courier } from '../types'

type CourierCertificateModalProps = {
  courier: Courier
  onClose: () => void
}

function fileBaseName(name: string): string {
  return name.trim().replace(/\s+/g, '-').toLowerCase()
}

function CourierCertificateModal({ courier, onClose }: CourierCertificateModalProps) {
  const certificateRef = useRef<HTMLDivElement>(null)
  const [exporting, setExporting] = useState<'png' | 'pdf' | null>(null)
  const [exportError, setExportError] = useState<string | undefined>(undefined)

  const photo = courier.selfiePreview ?? courier.documentPreview

  const renderCanvas = async () => {
    if (!certificateRef.current) throw new Error('Certificate is not ready yet')
    const { default: html2canvas } = await import('html2canvas')
    return html2canvas(certificateRef.current, { backgroundColor: null, scale: 2, useCORS: true })
  }

  const handleDownloadPng = async () => {
    setExportError(undefined)
    setExporting('png')
    try {
      const canvas = await renderCanvas()
      const link = document.createElement('a')
      link.download = `${fileBaseName(courier.name)}-certificate.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Failed to export image')
    } finally {
      setExporting(null)
    }
  }

  const handleDownloadPdf = async () => {
    setExportError(undefined)
    setExporting('pdf')
    try {
      const canvas = await renderCanvas()
      const { jsPDF } = await import('jspdf')
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [canvas.width, canvas.height] })
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, canvas.width, canvas.height)
      pdf.save(`${fileBaseName(courier.name)}-certificate.pdf`)
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Failed to export PDF')
    } finally {
      setExporting(null)
    }
  }

  return (
    <Modal title="Account certificate" onClose={onClose}>
      <div className="certificate-preview-wrap">
        <div className="certificate" ref={certificateRef}>
          <span className="certificate-badge" aria-hidden="true">
            🎉
          </span>
          <h2 className="certificate-heading">Congratulations!</h2>
          <p className="certificate-subheading">Your accounts are created</p>

          {photo && <img className="certificate-photo" src={photo} alt="" crossOrigin="anonymous" />}

          <p className="certificate-name">{courier.name}</p>

          <div className="certificate-platforms">
            {courier.platforms.map((entry) => (
              <div key={entry.platform} className="certificate-platform">
                <PlatformIcon platform={entry.platform} size={32} />
                <span>{entry.platform}</span>
              </div>
            ))}
          </div>

          <p className="certificate-date">{new Date().toLocaleDateString()}</p>
        </div>
      </div>

      {exportError && (
        <p className="field-error" role="alert">
          {exportError}
        </p>
      )}

      <div className="modal-actions">
        <Button type="button" variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button type="button" variant="soft" disabled={exporting !== null} onClick={handleDownloadPng}>
          <Download size={16} weight="bold" /> {exporting === 'png' ? 'Exporting…' : 'Download PNG'}
        </Button>
        <Button type="button" variant="primary" disabled={exporting !== null} onClick={handleDownloadPdf}>
          <FilePdf size={16} weight="bold" /> {exporting === 'pdf' ? 'Exporting…' : 'Download PDF'}
        </Button>
      </div>
    </Modal>
  )
}

export default CourierCertificateModal
