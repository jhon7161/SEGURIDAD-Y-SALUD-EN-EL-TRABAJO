import { useNavigate, useParams } from 'react-router-dom';
import { EmployeeProfileView } from './EmployeeProfileView';

export function EmployeeProfileByIdPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();

  if (!id) {
    return null;
  }

  return (
    <EmployeeProfileView
      employeeId={id}
      onBack={() => navigate('/app/colaboradores')}
    />
  );
}
