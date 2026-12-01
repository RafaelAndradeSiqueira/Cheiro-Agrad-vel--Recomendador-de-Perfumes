import { useProfile } from '../../api/hooks';
import { ErrorNotice, LoadingState } from '../../components/Feedback';
import { FavoritesPanel } from './FavoritesPanel';
import { ProfilePreferencesForm } from './ProfilePreferencesForm';

export function ProfilePage() {
  const { data: profile, isLoading, error } = useProfile();

  if (isLoading) return <LoadingState />;
  if (error || !profile) return <ErrorNotice message="Não foi possível carregar seu perfil." />;

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_20rem]">
      <ProfilePreferencesForm profile={profile} />
      <FavoritesPanel />
    </div>
  );
}
