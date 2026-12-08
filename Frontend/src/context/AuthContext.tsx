import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Usuario, AuthContextType } from '../types';
import { authService } from '../services/api';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<Usuario | null>(() => {
    try {
      const storedUser = localStorage.getItem('currentUser');
      const storedToken = localStorage.getItem('token');
      if (storedUser && storedToken) {
        return JSON.parse(storedUser);
      }
    } catch {
      localStorage.removeItem('currentUser');
      localStorage.removeItem('token');
    }
    return null;
  });

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      const storedUser = localStorage.getItem('currentUser');
      const storedToken = localStorage.getItem('token');
      return Boolean(storedUser && storedToken);
    } catch {
      return false;
    }
  });

  const refreshUser = useCallback(async (): Promise<void> => {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const freshUser = await authService.getMe();
      setUser(freshUser);
      localStorage.setItem('currentUser', JSON.stringify(freshUser));
    } catch {
      // Si el token expiró, el interceptor de Axios redirige a /login
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      void refreshUser();
    }
  }, [isAuthenticated, refreshUser]);

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      const response = await authService.login(email, password);
      const { token, user: userData } = response;

      localStorage.setItem('token', token);
      localStorage.setItem('currentUser', JSON.stringify(userData));
      setUser(userData);
      setIsAuthenticated(true);
      return true;
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Correo o contraseña incorrectos';
      throw new Error(message);
    }
  };

  const logout = () => {
    setUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem('token');
    localStorage.removeItem('currentUser');
    localStorage.removeItem('registeredUsers');
  };

  const register = async (
    userData: Partial<Usuario> & { confirmarPassword: string }
  ): Promise<boolean> => {
    try {
      const { confirmarPassword, ...payload } = userData;
      void confirmarPassword;
      await authService.register(payload);
      return true;
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'No se pudo crear la cuenta';
      throw new Error(message);
    }
  };

  const updateUser = async (userData: Partial<Usuario> & { password?: string }): Promise<void> => {
    if (!user) return;
    const updatedUser = await authService.updateUser(userData);
    setUser(updatedUser);
    localStorage.setItem('currentUser', JSON.stringify(updatedUser));
  };

  const can = useCallback(
    (permiso: string): boolean => {
      if (!user) return false;
      if (user.rolCodigo === 'gerente_general' || user.rol === 'Administrador') return true;
      if (Array.isArray(user.permisos)) {
        return user.permisos.includes(permiso);
      }
      return false;
    },
    [user]
  );

  const canAny = useCallback(
    (permisos: string[]): boolean => {
      return permisos.some((p) => can(p));
    },
    [can]
  );

  const value: AuthContextType = {
    user,
    login,
    logout,
    register,
    updateUser,
    refreshUser,
    can,
    canAny,
    isAuthenticated,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth debe ser usado dentro de un AuthProvider');
  }
  return context;
};
