import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Edit, Save, User, Mail, Phone, Briefcase, Camera, Building2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Avatar from '../components/ui/Avatar';
import Button from '../components/ui/Button';
import Swal from 'sweetalert2';
import { getSwalConfig } from '../utils/swalTheme';
import { tc } from '../utils/themeClasses';

const Perfil: React.FC = () => {
  const { user, updateUser } = useAuth();
  const { isDark } = useTheme();
  const [isEditing, setIsEditing] = useState(false);
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [pendingBase64, setPendingBase64] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    nombre:    user?.nombre    || '',
    apellidos: user?.apellidos || '',
    telefono:  user?.telefono  || '',
  });

  useEffect(() => {
    setFormData({
      nombre:    user?.nombre    || '',
      apellidos: user?.apellidos || '',
      telefono:  user?.telefono  || '',
    });
  }, [user]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Archivo inválido', text: 'Solo se permiten imágenes.', timer: 2000, showConfirmButton: false });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'warning', title: 'Imagen muy grande', text: 'Máximo 2 MB.', timer: 2000, showConfirmButton: false });
      return;
    }

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64 = ev.target?.result as string;
      setPreviewImg(base64);
      setPendingBase64(base64);
      if (!isEditing) {
        try {
          await updateUser({ fotoPerfil: base64 });
          setPreviewImg(null);
          setPendingBase64(null);
          Swal.fire({
            ...getSwalConfig(isDark),
            icon: 'success',
            title: 'Foto actualizada',
            text: 'Tu foto de perfil quedó guardada en la base de datos.',
            timer: 1800,
            showConfirmButton: false,
          });
        } catch {
          Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo guardar la foto en el servidor.' });
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    try {
      const payload: Record<string, string> = { ...formData };
      if (pendingBase64) {
        payload.fotoPerfil = pendingBase64;
      }
      await updateUser(payload);
      setIsEditing(false);
      setPreviewImg(null);
      setPendingBase64(null);
      Swal.fire({
        ...getSwalConfig(isDark),
        icon: 'success',
        title: 'Perfil actualizado',
        text: 'Tus datos han sido guardados permanentemente',
        timer: 2000,
        showConfirmButton: false,
      });
    } catch {
      Swal.fire({
        ...getSwalConfig(isDark),
        icon: 'error',
        title: 'Error',
        text: 'No se pudieron guardar los cambios en el servidor.',
      });
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    setPreviewImg(null);
    setPendingBase64(null);
    setFormData({
      nombre:    user?.nombre    || '',
      apellidos: user?.apellidos || '',
      telefono:  user?.telefono  || '',
    });
  };

  const currentPhoto = previewImg || user?.fotoPerfil;

  const fieldIcon = (icon: React.ReactNode) => (
    <span className="text-light-accent dark:text-codaini-cyan mr-2">{icon}</span>
  );

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className={`text-3xl font-bold ${tc.textHeading}`}>Mi Perfil</h1>
        <p className={`mt-1 ${tc.textMuted}`}>Información personal y credenciales de cuenta</p>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
        className={`${tc.cardShadow} p-8`}>
        <div className="flex items-start justify-between mb-8 gap-4 flex-wrap">
          <div className="flex items-center space-x-5">
            <div className="relative group">
              {currentPhoto ? (
                <img
                  src={currentPhoto}
                  alt="Foto de perfil"
                  className="w-20 h-20 rounded-full object-cover ring-4 ring-light-accent/20 dark:ring-codaini-cyan/20"
                />
              ) : (
                <Avatar
                  src={undefined}
                  iniciales={user?.iniciales}
                  size="xl"
                  className="ring-4 ring-light-accent/20 dark:ring-codaini-cyan/20"
                />
              )}

              <button
                onClick={() => fileInputRef.current?.click()}
                className="absolute inset-0 flex items-center justify-center rounded-full
                           bg-black/0 group-hover:bg-black/50 transition-all duration-200 cursor-pointer"
                title="Cambiar foto de perfil"
              >
                <Camera className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />

              {previewImg && (
                <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-light-accent dark:bg-codaini-cyan rounded-full flex items-center justify-center">
                  <Camera className="w-3 h-3 text-white dark:text-codaini-navy" />
                </span>
              )}
            </div>

            <div>
              <h2 className={`text-2xl font-bold ${tc.textPrimary}`}>
                {user?.nombre} {user?.apellidos}
              </h2>
              <p className="text-light-accent dark:text-codaini-cyan font-semibold mt-0.5">
                {user?.rolNombre || user?.rol}
              </p>
              <p className={`text-xs mt-1 ${tc.textMuted}`}>Haz clic en la foto para cambiarla</p>
            </div>
          </div>

          <div className="flex gap-2">
            {isEditing && (
              <Button variant="secondary" onClick={handleCancel}>Cancelar</Button>
            )}
            <Button
              variant={isEditing ? 'success' : 'secondary'}
              icon={isEditing ? <Save className="w-4 h-4" /> : <Edit className="w-4 h-4" />}
              onClick={isEditing ? handleSave : () => setIsEditing(true)}
            >
              {isEditing ? 'Guardar' : 'Editar'}
            </Button>
          </div>
        </div>

        <div className={`border-t ${tc.border} pt-6 grid grid-cols-1 md:grid-cols-2 gap-6`}>
          <div>
            <label className={`${tc.inputLabel} flex items-center`}>
              {fieldIcon(<User className="w-4 h-4" />)} Nombre
            </label>
            {isEditing ? (
              <input type="text" value={formData.nombre} onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                className={tc.input} />
            ) : (
              <p className={`py-2 ${tc.textPrimary}`}>{user?.nombre}</p>
            )}
          </div>

          <div>
            <label className={`${tc.inputLabel} flex items-center`}>
              {fieldIcon(<User className="w-4 h-4" />)} Apellidos
            </label>
            {isEditing ? (
              <input type="text" value={formData.apellidos} onChange={(e) => setFormData({ ...formData, apellidos: e.target.value })}
                className={tc.input} />
            ) : (
              <p className={`py-2 ${tc.textPrimary}`}>{user?.apellidos || '—'}</p>
            )}
          </div>

          <div>
            <label className={`${tc.inputLabel} flex items-center`}>
              {fieldIcon(<Mail className="w-4 h-4" />)} Correo electrónico
            </label>
            <p className={`py-2 ${tc.textMuted}`}>{user?.email}</p>
          </div>

          <div>
            <label className={`${tc.inputLabel} flex items-center`}>
              {fieldIcon(<Phone className="w-4 h-4" />)} Teléfono
            </label>
            {isEditing ? (
              <input type="tel" value={formData.telefono} onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                className={tc.input} />
            ) : (
              <p className={`py-2 ${tc.textPrimary}`}>{user?.telefono || '—'}</p>
            )}
          </div>

          <div>
            <label className={`${tc.inputLabel} flex items-center`}>
              {fieldIcon(<Briefcase className="w-4 h-4" />)} Perfil / Cargo
            </label>
            <p className={`py-2 ${tc.textPrimary}`}>
              {user?.rolNombre || user?.rol}{user?.cargo ? ` · ${user.cargo}` : ''}
            </p>
          </div>

          <div>
            <label className={`${tc.inputLabel} flex items-center`}>
              {fieldIcon(<Building2 className="w-4 h-4" />)} Área / Empresa
            </label>
            <p className={`py-2 ${tc.textMuted}`}>
              {user?.clienteEmpresa || user?.area || 'General'}
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Perfil;
