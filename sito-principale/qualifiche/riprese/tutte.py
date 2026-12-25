from gira import *
q=.5
gira('notte','out/film.mp4',1920,960,12,lambda t:(.045*np.sin(2*np.pi*t),0,.04+.21*giro(t)),(.56,.60),NOTTE,batte(RN),gamma=.90,zoom=1.02)
gira('notte','out/film-m.mp4',900,1120,12,lambda t:(.03*np.sin(2*np.pi*t),0,.04+.17*giro(t)),(.655,.60),NOTTE,batte(RN),gamma=.90,zoom=1.02)
gira('denuncia','out/denuncia.mp4',1120,700,7.2,lambda t:(.03*np.sin(2*np.pi*t),0,.02+.13*giro(t)),(.55,.5),gamma=.86,zoom=1.03)
gira('bando','out/colloquio.mp4',1120,700,7.2,lambda t:(.045*np.sin(2*np.pi*t),0,.02+.10*giro(t)),(.47,.5),gamma=.86,zoom=1.03)
gira('ufficidesk','out/urp.mp4',1120,700,7.2,lambda t:(.03*np.sin(2*np.pi*t),0,.02+.20*giro(t)),(.5,.5),gamma=.86,zoom=1.02)
gira('porto-darmi','out/armi.mp4',1280,800,7.2,lambda t:(.05*np.sin(2*np.pi*t),.02*np.sin(2*np.pi*t),.0+.12*giro(t)),(.45,.40),zoom=1.04)
gira('giuramento','out/concorso.mp4',1800,1000,8.4,lambda t:(.05*np.sin(2*np.pi*t),0,.02+.13*giro(t)),(.42,.62),zoom=1.03)
gira('giorno','out/giorno.mp4',1800,900,8.4,lambda t:(.05*np.sin(2*np.pi*t),0,.02+.14*giro(t)),(.42,.6),GIORNO,batte(RG),zoom=1.03)
print('FATTO')
