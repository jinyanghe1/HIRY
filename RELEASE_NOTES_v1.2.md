# HIRY v1.2.0 Release Notes

**Release Date**: 2026-02-24  
**Version**: 1.2.0  
**Previous Version**: 1.0.0

---

## 🎯 Overview

This major release completes F17 Router Refactoring and introduces comprehensive infrastructure for F19 Zoom OAuth integration and F15/F20 feature specifications.

### Key Metrics
- **API Tests**: 92/92 passing ✅
- **Mount Smoke Tests**: 4/4 passing ✅  
- **Build Status**: Client + Server both successful

---

## ✨ Features & Improvements

### 1. **F17 - Router Refactoring & Standardization** ✅

#### What's New
- **Route Constants**: Established `APP_ROUTES` in `client/src/routes.ts` as single source of truth for frontend paths
- **Canonical Paths**: Standardized API endpoints:
  - `/api/job-descriptions` (canonical) 
  - `/api/resumes/aggregate/by-position` (instead of `by_position`)
  - `/email/send` (canonical frontend path)
  
- **Backward Compatibility**: Maintained deprecated alias routes:
  - `/api/jd` → `/api/job-descriptions`
  - `/emails/send` → `/email/send`
  - `by_position` → `by-position`

#### Testing & Validation
- **New test suite**: `test/run-mount-smoke-tests.js` validates route mounting order
  - ✅ Job descriptions canonical path: HTTP 200
  - ✅ JD alias path: HTTP 200  
  - ✅ Aggregate endpoints: HTTP 200
  - ✅ 404 error handling: HTTP 404

- **Frontend routing tests**: `client/src/components/__tests__/routing.test.tsx`
  - Email center redirect validation
  - 404 fallback behavior
  - APP_ROUTES constant integrity

#### Files Modified
- `client/src/routes.ts` - Route constants expansion
- `client/src/App.tsx` - Unified route usage
- `client/src/components/Layout.tsx` - Navigation consistency
- `server/src/index.ts` - Mount order optimization

---

### 2. **F16 - Email Center Improvements** ✅

#### What's New
- Fixed 7 API/frontend protocol mismatches
- New email center page with unified editor interface
- Added recipient editing capabilities
- Draft and template saving workflows

#### API Updates
- `POST /api/emails/render`: Optional `resume_id` parameter
- `POST /api/emails/send`: Flexible content field handling  
- `POST /api/emails/ai-generate`: Component type support
- `POST /api/emails/drafts`: New draft saving endpoint

#### UI/UX Improvements
- Left editor + right template panel layout
- Drag-and-drop context fix for cross-area operations
- Manual and pre-filled recipient support
- Recipient tag input editing

---

### 3. **Planned Features (Specs Added)**

#### F19 - Zoom OAuth Integration 🔜
- **Server-to-Server OAuth**: Account-level OAuth flow
- **OAuth 2.0 Implementation**: User-level Zoom access
- Backend implementation steps documented
- Frontend authentication flow outlined
- Configuration validation endpoints prepared

#### F15 - Kanban Board for Interview Pipeline 🔜
- **Frontend**: React component + dnd-kit integration
- **Backend**: New database schema with `interview_stages`
- **Features**: Drag-drop stage transitions, filtering, bulk actions
- **7-phase rollout**: Config → Query → Component → Styling → Dnd-kit → Actions → Persistence

#### F20 - Dual-View Interview Calendar 🔜
- **Calendar View**: 7-day "course table" style layout
- **List View**: Sortable/filterable interview list
- **Sync**: Real-time updates between views
- **Backend**: New endpoints for calendar data retrieval

---

## 📊 API & Database

### Total API Coverage
- **92 API test cases** - All passing
- **Core entities**: Resumes, Interviews, Transcriptions, Email Templates, Job Descriptions, Skill Tags, Evaluations
- **New endpoints**: `/api/system/version` for version checking

### Database
- **Engine**: SQLite3 with FTS5 full-text search
- **Schema**: 16+ tables with proper indexing
- **Migrations**: Automatic on startup

---

## 🧪 Quality Assurance

### Test Results
```
API Unit Tests:     92/92 ✅
Mount Smoke Tests:    4/4 ✅
Desktop Build:        ✅
Build Time:         ~5-7 seconds
Gzip Size:          ~506 KB (client bundle)
```

### Risk Assessment
- ✅ No breaking changes to existing APIs
- ✅ Backward compatible with deprecated routes
- ✅ No new external dependencies
- ✅ Database schema unchanged

---

## 📦 Installation & Deployment

### Web Application
```bash
npm install:all   # Install all dependencies
npm run build     # Build client + server
npm start         # Start server (http://localhost:3000)
```

### Desktop (Electron)
```bash
npm run pack:desktop      # Pack for distribution
npm run dist:desktop      # Build installer
npm run dist:dmg          # Build macOS DMG
```

---

## 🔄 Migration Guide

### For Users
- No manual actions required
- Email send functionality available at `/email/send` (old `/emails/send` redirects automatically)
- Job descriptions accessible via both `/api/job-descriptions` and `/api/jd`

### For Developers
- Update hardcoded route references to use `APP_ROUTES` constants from `client/src/routes.ts`
- Mount new routes before existing `:id` patterns to prevent masking
- Run mount smoke test before deployment: `node test/run-mount-smoke-tests.js`

---

## 📋 Known Limitations

1. **Email Center**: Drafts feature is new; full email history integration pending
2. **Route Aliases**: `/api/jd` will be deprecated in v2.0; migrate before then
3. **Chunking Warning**: Client bundle shows chunking optimization opportunity (non-critical)

---

## 🚀 Next Steps

### Immediate (v1.3)
- Implement F19 Zoom OAuth integration
- Add F15 Kanban board component
- Begin F20 calendar view development

### Medium-term (v1.4+)
- Finish F15 persistence layer
- Complete F20 dual-view synchronization
- Performance optimization for large resume sets

---

## 🙏 Contributors & Credits

This release represents significant engineering work in:
- Route standardization & testing infrastructure
- Email workflow refinement  
- Comprehensive feature planning for Phase 2 features

---

## 📝 Change Log Summary

| Component | Status | Files Changed |
|-----------|--------|-------------|
| Route Constants | ✅ Complete | 4 files |
| Route Tests | ✅ Complete | 2 files (new) |
| Email Center | ✅ Complete | 6 files |
| Build System | ✅ Updated | 3 version bumps |
| Feature Specs | ✅ Documented | TODO.md, FEATURE.md |

---

**For detailed technical changes**, see [UPDATE.md](UPDATE.md) entries:
- ENTRY-20260224-121500: F17 Router Refactoring
- ENTRY-20260223-210900: F16 Email Center Fixes
- ENTRY-20260223-164159: Electron Desktop Packaging
- ENTRY-20260223-160206: API Unit Tests Expansion

---

**Questions?** Check [FEATURE.md](FEATURE.md) for detailed feature matrices or [TODO.md](TODO.md) for implementation tracking.
