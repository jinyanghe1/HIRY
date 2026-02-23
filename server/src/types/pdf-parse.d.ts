declare module 'pdf-parse' {
  interface PDFInfo {
    PDFFormatVersion: string
    IsAcroFormPresent: boolean
    IsXFAPresent: boolean
    Title: string
    Author: string
    Creator: string
  }
  
  interface PDFData {
    numpages: number
    numrender: number
    info: PDFInfo
    metadata: any
    version: string
    text: string
  }

  function pdfParse(dataBuffer: Buffer, options?: any): Promise<PDFData>
  export = pdfParse
}
