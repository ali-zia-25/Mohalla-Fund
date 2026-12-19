import React from 'react';
import { Navigate } from 'react-router-dom';
import { useCurrentUser } from '../../hooks/useQueries';
import { hasRole } from '../../policies/permissions';
import type { Role } from '../../types';
import { LoadingSkeleton } from '../ui';

export function ProtectedRoute({
  roles,
  children,
}: {
  roles: Array<Exclude<Role, 'public'>>;
  children: React.ReactNode;
}) {
  const { data: user, isLoading } = useCurrentUser();

  if (isLoading) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <LoadingSkeleton rows={3} />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!hasRole(user, roles)) {
    return <Navigate to="/unauthorized" replace />;
  }
  return <>{children}</>;
}
