import { createContext, useContext, useEffect, useState } from "react";
import type { IUser } from "../assets/assets";
import api from "../configs/api";
import toast from "react-hot-toast";

interface AuthContextProps {
    isLoggedIn: boolean;
    setIsLoggedIn: (isLoggedIn: boolean) => void;
    user: IUser | null;
    setUser: (user: IUser | null) => void;
    login: (user: {email:string; password:string;})=>Promise<boolean>;
    signUp: (user: {name:string; email:string; password:string;})=>Promise<boolean>;
    logout: ()=>Promise<void>;

}


const AuthContext = createContext<AuthContextProps>({
    isLoggedIn: false,
    setIsLoggedIn: ()=>{},
    user: null,
    setUser: ()=>{},
    login: async () => false,
    signUp: async () => false,
    logout: async () => {},
})

// Turn an API/network error into a message worth showing the user
export const getErrorMessage = (error: any): string => {
    if (error?.response?.data?.message) return error.response.data.message;
    if (error?.response?.status === 429) return 'Too many attempts. Please try again later.';
    if (error?.code === 'ERR_NETWORK') return 'Cannot reach the server. Please check your connection and try again.';
    return error?.message || 'Something went wrong. Please try again.';
}

export const AuthProvider = ({children}: {children: React.ReactNode})=>{

    const [user, setUser] = useState<IUser | null>(null)
    const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false)

    const signUp = async ({name, email, password} : {name: string; email: string; password: string})=>{
           try {
              const {data} = await api.post('/api/auth/register',{name, email, password});
              if(data.user){
                setUser(data.user as IUser)
                setIsLoggedIn(true)
              }
              toast.success(data.message)
              return true
           } catch (error) {
                console.log(error);
                toast.error(getErrorMessage(error))
                return false
           }
    }

    const login = async ({email, password} : {email: string; password: string})=>{
        try {
            const {data} = await api.post('/api/auth/login',{email, password});
            if(data.user){
                setUser(data.user as IUser)
                setIsLoggedIn(true)
            }
            toast.success(data.message)
            return true
           } catch (error) {
                console.log(error);
                toast.error(getErrorMessage(error))
                return false
           }
    }

    const logout = async ()=>{
         try {
            const {data} = await api.post('/api/auth/logout');
            toast.success(data.message)
           } catch (error) {
                console.log(error);
           } finally {
                // Log out locally even if the server session had already expired
                setUser(null)
                setIsLoggedIn(false)
           }
    }

    const fetchUser = async ()=>{
        try {
            const {data} = await api.get('/api/auth/verify');
            if(data.user){
              setUser(data.user as IUser)
              setIsLoggedIn(true)
            }
           } catch {
                // Not logged in yet: nothing to show
           }
    }

    useEffect(()=>{
        (async ()=>{
            await fetchUser();
        })();
    },[])

    const value = {
       user, setUser,
       isLoggedIn, setIsLoggedIn,
       signUp, login, logout
    }

    return (
        <AuthContext.Provider value={value}>
             {children}
        </AuthContext.Provider>
    )
}

export const useAuth = ()=> useContext(AuthContext);
