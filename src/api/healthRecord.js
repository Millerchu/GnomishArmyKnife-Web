import request, {LONG_TRANSFER_TIMEOUT} from '@/api/request'

// 健康模块覆盖指标记录、趋势摘要、体检报告和报告上传。
export function listHealthRecords(params) {
  return request.get('/health-records', {params})
}

export function getHealthRecord(recordId) {
  return request.get(`/health-records/${recordId}`)
}

export function createHealthRecord(data) {
  return request.post('/health-records', data)
}

export function updateHealthRecord(id, data) {
  return request.put(`/health-records/${id}`, data)
}

export function deleteHealthRecord(id) {
  return request.delete(`/health-records/${id}`)
}

export function getHealthSummary(params) {
  return request.get('/health-records/summary', {params})
}

export function getHealthTrends(params) {
  return request.get('/health-records/trends', {params})
}

export function listHealthReports(params) {
  return request.get('/health-records/reports', {params})
}

export function createHealthReport(data) {
  return request.post('/health-records/reports', data)
}

export function updateHealthReport(id, data) {
  return request.put(`/health-records/reports/${id}`, data)
}

export function deleteHealthReport(id) {
  return request.delete(`/health-records/reports/${id}`)
}

export function getHealthReportDetails(reportId) {
  return request.get(`/health-records/reports/${reportId}/details`)
}

export function saveHealthReportDetails(reportId, data) {
  return request.put(`/health-records/reports/${reportId}/details`, data)
}

export function listHealthVisits(params) {
  return request.get('/health-records/visits', {params})
}

export function getHealthVisit(id) {
  return request.get(`/health-records/visits/${id}`)
}

export function createHealthVisit(data) {
  return request.post('/health-records/visits', data)
}

export function updateHealthVisit(id, data) {
  return request.put(`/health-records/visits/${id}`, data)
}

export function deleteHealthVisit(id) {
  return request.delete(`/health-records/visits/${id}`)
}

// 体检报告文件单独上传，业务表单只保存文件名和可访问地址。
export function uploadHealthReportFile(file) {
  const formData = new FormData()
  formData.append('file', file)
  return request.post('/health-records/reports/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    },
    timeout: LONG_TRANSFER_TIMEOUT
  })
}

const dentalCleaningsPath = '/health-records/dental-cleanings'

export function getDentalCleanings() {
  return request.get(dentalCleaningsPath)
}

export function createDentalCleaning(data) {
  return request.post(dentalCleaningsPath, data)
}

export function updateDentalCleaning(id, data) {
  return request.put(`${dentalCleaningsPath}/${id}`, data)
}

export function deleteDentalCleaning(id) {
  return request.delete(`${dentalCleaningsPath}/${id}`)
}

export function saveDentalReminder(data) {
  return request.put(`${dentalCleaningsPath}/reminder`, data)
}
