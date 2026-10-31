# Spec Delta

## Purpose

Gestionar el ciclo completo de selección de personal de una empresa, desde la requisición interna hasta la contratación, cumpliendo la normativa colombiana de hoja de vida, verificación de referencias, pruebas y afiliación a seguridad social.

## ADDED Requirements

### Requirement: Requisition creation
The system SHALL allow an authorized user to create a personnel requisition with position, site, salary range, justification and required profile.

#### Scenario: Create valid requisition
- **WHEN** an authorized user submits a requisition with all required fields
- **THEN** the system stores it in `draft` status and assigns a unique number

#### Scenario: Reject incomplete requisition
- **WHEN** a requisition is submitted without position or site
- **THEN** the system rejects it with a validation error

### Requirement: Requisition approval
The system SHALL require approval by an authorized role before a requisition becomes active.

#### Scenario: Approve requisition
- **WHEN** an approver approves a draft requisition
- **THEN** its status changes to `approved` and it becomes eligible for publication

#### Scenario: Reject requisition
- **WHEN** an approver rejects a requisition with a reason
- **THEN** its status changes to `rejected` and the reason is recorded

### Requirement: Vacancy publication
The system SHALL allow publishing an approved requisition as a public vacancy on the company portal.

#### Scenario: Publish vacancy
- **WHEN** an authorized user publishes an approved requisition
- **THEN** a public vacancy is created with a slug and visible on `/empresa/:slug/vacantes`

#### Scenario: Unpublish vacancy
- **WHEN** an authorized user unpublishes a vacancy
- **THEN** the vacancy is no longer visible publicly

### Requirement: Candidate application
The system SHALL allow external candidates to apply to a published vacancy with personal data and resume upload.

#### Scenario: Apply to vacancy
- **WHEN** a candidate submits an application with required data and resume
- **THEN** the system stores the application linked to the vacancy

#### Scenario: Prevent duplicate application
- **WHEN** a candidate applies twice with the same email to the same vacancy
- **THEN** the system rejects the duplicate

### Requirement: Candidate selection stages
The system SHALL support configurable selection stages (screening, interview, tests, references) with decisions per candidate.

#### Scenario: Advance candidate
- **WHEN** a reviewer advances a candidate to the next stage
- **THEN** the stage and decision are recorded with reviewer and timestamp

#### Scenario: Reject candidate
- **WHEN** a reviewer rejects a candidate with a reason
- **THEN** the candidate is marked rejected and the reason stored

### Requirement: Hiring conversion
The system SHALL convert a selected candidate into an employee and contract record.

#### Scenario: Hire selected candidate
- **WHEN** an authorized user hires a selected candidate
- **THEN** an employee and contract are created and linked to the candidate

#### Scenario: Prevent hiring non-selected
- **WHEN** hiring is attempted on a non-selected candidate
- **THEN** the system rejects the operation
