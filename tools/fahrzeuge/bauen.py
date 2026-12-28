"""python bauen.py NAME OUT  -  builds one ground vehicle, see fahrzeuge.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fahrzeuge, backen
k, size = fahrzeuge.BAU[sys.argv[1]](); backen.finish(k, os.path.abspath(sys.argv[2]), size)
